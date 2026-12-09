// Redaction — goldens are committed, so secrets must never reach them.
// Authorization headers and cookies are dropped from every recording; token
// and OTP fields are recorded as a shape descriptor (never the raw value).
// `tokens` fields are also normalized on replay so a fresh token on each side
// compares equal by shape.

import type { Spec } from './types.js';
import { isPlainObject, mapAtPath } from './util.js';

/** Headers kept in a golden (the "subset" of headers-of-record). */
export const RECORDED_HEADERS = ['content-type', 'content-disposition'] as const;

/** Dropped from every recording, unconditionally. */
export const SECRET_HEADERS = ['authorization', 'cookie', 'set-cookie', 'x-xsrf-token', 'x-csrf-token'] as const;

/** Body paths redacted by default wherever they appear. */
const DEFAULT_SECRET_PATHS = [
    'password',
    'password_confirmation',
    'current_password',
    'access_token',
    'refresh_token',
    'plain_text_token',
    'token',
    'secret',
    'otp',
    'recovery_codes',
];

function classify(raw: string): string {
    if (/^\d+$/.test(raw)) return `digits:${raw.length}`;
    if (/^[0-9a-f]+$/i.test(raw)) return `hex:${raw.length}`;
    if (/^[A-Za-z0-9_-]+$/.test(raw)) return `base64url:${raw.length}`;
    return `opaque:${raw.length}`;
}

/** Deterministic descriptor that asserts a secret's shape without storing it. */
export function redactValue(value: unknown): unknown {
    if (value === null || value === undefined) return value;
    const raw = typeof value === 'string' ? value : JSON.stringify(value);
    const list = Array.isArray(value) ? value : null;
    return {
        __redacted__: true,
        kind: list ? 'array' : 'scalar',
        shape: classify(raw ?? ''),
        count: list ? list.length : undefined,
    };
}

export function pickRecordedHeaders(headers: Record<string, string>): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
        const lower = k.toLowerCase();
        if ((SECRET_HEADERS as readonly string[]).includes(lower)) continue;
        if ((RECORDED_HEADERS as readonly string[]).includes(lower)) {
            // Compare the media type, not the charset decoration: Laravel
            // emits `application/json`, Nest appends `; charset=utf-8`. The
            // media type is the contract; charset is engine decoration.
            out[lower] = lower === 'content-type' ? v.split(';')[0]!.trim().toLowerCase() : v;
        }
    }
    return out;
}

export interface RedactResult {
    body: unknown;
    redactions: string[];
}

/** Redact body secrets for storage; returns the paths that were rewritten. */
export function redactBody(body: unknown, spec: Spec): RedactResult {
    const redactions = new Set<string>();
    let out = body;
    const paths = [...DEFAULT_SECRET_PATHS, ...(spec.redact ?? [])];
    for (const path of paths) {
        // Path may be a plain key (matched at any depth) or a concrete path.
        out = mapAtPath(out, path, (v) => {
            if (v === null || v === undefined) return v;
            if (isPlainObject(v) && '__redacted__' in v) return v;
            redactions.add(path);
            return redactValue(v);
        });
    }
    return { body: out, redactions: [...redactions].sort() };
}
