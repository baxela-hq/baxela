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
            `auth mode '${mode}' needs a real login, which lands with Phase K — specs that need it must carry requiresPhase: K`,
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

function authHeaders(auth: AuthSpec | undefined): Record<string, string> {
    if (!auth || auth.mode === 'none') return {};
    // Real token minting arrives with Phase K; machine tokens with F's token
    // infra are exercised from K/AAs. Until then an auth-having spec must be
    // skip-guarded — reaching here is a loud error, never a silent pass.
    throw new AuthUnavailableError(auth.mode);
}

export function requestHeaders(request: RequestSpec, auth: AuthSpec | undefined): Record<string, string> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        // Pin the locale: Laravel localizes error envelopes by
        // Accept-Language, and its headerless fallback picks the first
        // ACTIVE language in unordered DB order (ar after a 6-language
        // reseed) — recording would be nondeterministic without this.
        // Specs may override; per-locale specs come with the i18n catalogs.
        'Accept-Language': 'en',
        ...authHeaders(auth),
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
    const headers = requestHeaders(request, auth);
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
