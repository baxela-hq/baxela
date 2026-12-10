// HTTP client for both oracles. Always requests JSON (Laravel renders the
// safety envelope only for Accept: application/json; HTML-accept errors
// surface as Laravel's HTML 500 page) and always carries the tenant signal.

import { config } from './config.js';
import { buildQuery } from './util.js';
import type { AuthSpec, RequestSpec } from './types.js';

export interface RawResponse {
    status: number;
    headers: Record<string, string>;
    contentType: string;
    buffer: Buffer;
    json: unknown | undefined;
    isJson: boolean;
}

export class AuthUnavailableError extends Error {
    constructor(mode: string) {
        super(
            `auth mode '${mode}' could not be minted — check the PARITY_*_EMAIL/PASSWORD env against the running stacks`,
        );
        this.name = 'AuthUnavailableError';
    }
}

export function resolveBase(side: 'laravel' | 'nest'): string {
    return side === 'laravel' ? config.laravelBaseUrl : config.nestBaseUrl;
}

export function buildUrl(base: string, request: RequestSpec): string {
    const cleanBase = base.replace(/\/$/, '');
    const cleanPath = request.path.startsWith('/') ? request.path : `/${request.path}`;
    const qs = buildQuery(request.query);
    return `${cleanBase}${cleanPath}${qs ? `?${qs}` : ''}`;
}

// ---------------------------------------------------------------------------
// Auth minting (K, R2-05). Real logins against each side — determined per
// (side, actor email) and cached for the run so the per-IP sign-in throttle is
// only touched once per actor per side. Machine tokens are minted through the
// admin endpoint with the super-admin session.
// ---------------------------------------------------------------------------
const tokenCache = new Map<string, Promise<string>>();

async function mintToken(base: string, email: string, password: string): Promise<string> {
    const key = `${base}|${email}`;
    const cached = tokenCache.get(key);
    if (cached) return cached;

    const pending = (async () => {
        const res = await fetch(`${base.replace(/\/$/, '')}/auth/public/auth/signin`, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'Accept-Language': 'en',
                'X-Tenant-Host': config.tenantHost,
            },
            body: JSON.stringify({ email, password, device_name: 'parity-harness' }),
        });
        const json = (await res.json().catch(() => undefined)) as { data?: { token?: unknown } } | undefined;
        const token = json?.data?.token;
        if (typeof token !== 'string' || token === '') {
            throw new Error(`parity: sign-in failed for ${email} on ${base} (status ${res.status})`);
        }
        return token;
    })();

    tokenCache.set(key, pending);
    pending.catch(() => tokenCache.delete(key));
    return pending;
}

async function mintMachineToken(base: string, abilities: string[]): Promise<string> {
    const superToken = await mintToken(base, config.actors.superAdmin.email, config.actors.superAdmin.password);
    const res = await fetch(`${base.replace(/\/$/, '')}/auth/admin/machine-tokens`, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'Accept-Language': 'en',
            'X-Tenant-Id': '1',
            Authorization: `Bearer ${superToken}`,
        },
        body: JSON.stringify({ name: 'parity-machine', abilities }),
    });
    const json = (await res.json().catch(() => undefined)) as { data?: { token?: unknown } } | undefined;
    const token = json?.data?.token;
    if (typeof token !== 'string' || token === '') {
        throw new Error(`parity: machine-token minting failed on ${base} (status ${res.status})`);
    }
    return token;
}

async function authHeaders(base: string, auth: AuthSpec | undefined): Promise<Record<string, string>> {
    if (!auth || auth.mode === 'none') return {};
    try {
        if (auth.mode === 'machine') {
            return { Authorization: `Bearer ${await mintMachineToken(base, auth.abilities)}` };
        }
        const actor =
            auth.mode === 'super-admin'
                ? config.actors.superAdmin
                : auth.mode === 'admin'
                  ? config.actors.admin
                  : config.actors.user;
        return { Authorization: `Bearer ${await mintToken(base, actor.email, actor.password)}` };
    } catch (err) {
        const wrapped = new AuthUnavailableError(auth.mode);
        wrapped.cause = err;
        throw wrapped;
    }
}

export async function requestHeaders(base: string, request: RequestSpec, auth: AuthSpec | undefined): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        // Pin the locale: Laravel localizes error envelopes by
        // Accept-Language, and its headerless fallback picks the first
        // ACTIVE language in unordered DB order (ar after a 6-language
        // reseed) — recording would be nondeterministic without this.
        // Specs may override; per-locale specs come with the i18n catalogs.
        'Accept-Language': 'en',
        ...(await authHeaders(base, auth)),
        ...(request.headers ?? {}),
    };
    const tenantHost = request.tenantHost === undefined ? config.tenantHost : request.tenantHost;
    if (tenantHost) headers['X-Tenant-Host'] = tenantHost;
    if (request.tenantId !== undefined && request.tenantId !== null) headers['X-Tenant-Id'] = String(request.tenantId);
    if (request.body !== undefined) headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
    return headers;
}

export async function send(base: string, request: RequestSpec, auth?: AuthSpec): Promise<RawResponse> {
    const url = buildUrl(base, request);
    const headers = await requestHeaders(base, request, auth);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);
    try {
        const res = await fetch(url, {
            method: request.method,
            headers,
            body: request.body === undefined ? undefined : JSON.stringify(request.body),
            signal: controller.signal,
        });
        const buffer = Buffer.from(await res.arrayBuffer());
        const contentType = res.headers.get('content-type') ?? '';
        const responseHeaders: Record<string, string> = {};
        res.headers.forEach((v, k) => {
            responseHeaders[k.toLowerCase()] = v;
        });
        const isJson = /application\/json/i.test(contentType);
        let json: unknown | undefined;
        if (isJson && buffer.length > 0) {
            try {
                json = JSON.parse(buffer.toString('utf8'));
            } catch {
                json = undefined;
            }
        }
        return { status: res.status, headers: responseHeaders, contentType, buffer, json, isJson };
    } finally {
        clearTimeout(timer);
    }
}
