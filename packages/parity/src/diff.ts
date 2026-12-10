// Differ: compare a replayed Nest response with the committed Laravel golden.
// Normalizers are applied symmetrically (golden and actual) so a real diff is
// never hidden; only the spec's explicitly opted-in fields move.

import { applyNormalizers } from './normalize.js';
import { pretty, unifiedDiff } from './util.js';
import { pickRecordedHeaders, redactBody } from './redact.js';
import { compareBinary, describeBinary } from './binary.js';
import { config } from './config.js';
import type { AuthSpec, GoldenResponse, RequestSpec, Spec } from './types.js';
import type { RawResponse } from './http.js';

// Engine-level base-URL canonicalization — the ONE normalization that is
// not a per-spec opt-in, because the two stacks are *defined* to live on
// different base URLs (Laravel :8085, Nest :8090). Scope is exactly the
// paginator's absolute URLs: top-level links.{first,last,prev,next},
// meta.path, meta.links[].url. Everything else (media/file URLs in data)
// stays opt-in via the 'fileUrls' rule. Applied symmetrically at diff
// time only — goldens are stored raw (the Laravel truth).
const BASE_PLACEHOLDER = '{{base}}';

function stripBase(value: unknown, base: string): unknown {
    return typeof value === 'string' && value.startsWith(base) ? BASE_PLACEHOLDER + value.slice(base.length) : value;
}

export function canonicalizeBaseUrls(body: unknown, base: string): unknown {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
    const root = structuredClone(body) as Record<string, unknown>;

    if (root['links'] && typeof root['links'] === 'object' && !Array.isArray(root['links'])) {
        const links = { ...(root['links'] as Record<string, unknown>) };
        for (const key of ['first', 'last', 'prev', 'next']) {
            links[key] = stripBase(links[key], base);
        }
        root['links'] = links;
    }

    if (root['meta'] && typeof root['meta'] === 'object' && !Array.isArray(root['meta'])) {
        const meta = { ...(root['meta'] as Record<string, unknown>) };
        meta['path'] = stripBase(meta['path'], base);
        if (Array.isArray(meta['links'])) {
            meta['links'] = meta['links'].map((entry) =>
                entry && typeof entry === 'object'
                    ? { ...(entry as object), url: stripBase((entry as Record<string, unknown>)['url'], base) }
                    : entry,
            );
        }
        root['meta'] = meta;
    }

    return root;
}

export interface ResponseDiff {
    equal: boolean;
    diff: string;
    expected: unknown;
    actual: unknown;
}

/** Build the redacted, committable golden for one Laravel response. */
export function buildGoldenResponse(
    name: string,
    request: RequestSpec,
    authMode: AuthSpec['mode'],
    res: RawResponse,
    spec: Spec,
): GoldenResponse {
    const headers = pickRecordedHeaders(res.headers);
    if (!res.isJson) {
        return {
            name,
            request,
            authMode,
            status: res.status,
            headers,
            body: null,
            binary: describeBinary(res),
            redactions: [],
        };
    }
    const { body, redactions } = redactBody(res.json, spec);
    return { name, request, authMode, status: res.status, headers, body, binary: null, redactions };
}

export function diffResponse(spec: Spec, golden: GoldenResponse, actual: RawResponse): ResponseDiff {
    if (golden.binary) {
        const diffs = compareBinary(
            golden,
            { status: actual.status, descriptor: describeBinary(actual) },
            spec.binary ?? { compare: 'sha256' },
        );
        return {
            equal: diffs.length === 0,
            diff: diffs.length ? diffs.join('\n') + '\n' : '',
            expected: golden.binary,
            actual: describeBinary(actual),
        };
    }

    const expectedHeaders = golden.headers;
    const actualHeaders = pickRecordedHeaders(actual.headers);
    const headerDiff = unifiedDiff(
        pretty(expectedHeaders).split('\n'),
        pretty(actualHeaders).split('\n'),
        'golden.headers',
        'actual.headers',
    );

    const expectedNorm = applyNormalizers(canonicalizeBaseUrls(golden.body, config.laravelBaseUrl), spec).body;
    const actualNorm = applyNormalizers(canonicalizeBaseUrls(actual.json, config.nestBaseUrl), spec).body;
    const bodyDiff = unifiedDiff(pretty(expectedNorm).split('\n'), pretty(actualNorm).split('\n'), 'golden.body', 'actual.body');

    const statusNote = golden.status === actual.status ? '' : `status: ${golden.status} != ${actual.status}\n`;
    const diff = statusNote + headerDiff + bodyDiff;
    return {
        equal: diff.length === 0,
        diff,
        expected: { status: golden.status, headers: expectedHeaders, body: expectedNorm },
        actual: { status: actual.status, headers: actualHeaders, body: actualNorm },
    };
}
