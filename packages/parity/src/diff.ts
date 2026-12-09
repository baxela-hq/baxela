// Differ: compare a replayed Nest response with the committed Laravel golden.
// Normalizers are applied symmetrically (golden and actual) so a real diff is
// never hidden; only the spec's explicitly opted-in fields move.

import { applyNormalizers } from './normalize.js';
import { pretty, unifiedDiff } from './util.js';
import { pickRecordedHeaders, redactBody } from './redact.js';
import { compareBinary, describeBinary } from './binary.js';
import type { AuthSpec, GoldenResponse, RequestSpec, Spec } from './types.js';
import type { RawResponse } from './http.js';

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

    const expectedNorm = applyNormalizers(golden.body, spec).body;
    const actualNorm = applyNormalizers(actual.json, spec).body;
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
