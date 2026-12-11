// Normalizer engine. Applied identically to the golden (Laravel) body and the
// replay (Nest) body before comparison — so identity relationships survive
// while engine-only artifacts are erased. Every rule is opt-in per spec and
// was safety-checked at load time (see safety.ts).

import { readFileSync } from 'node:fs';
import type { NormalizerSpec, Spec } from './types.js';
import { deepClone, mapAtPath } from './util.js';
import { fixtureFile } from './paths.js';
import { redactValue } from './redact.js';

export interface NormalizeOutcome {
    body: unknown;
    warnings: string[];
}

type Mapping = Record<string, unknown>;

function loadMapping(name: string): Mapping {
    const file = fixtureFile(name);
    if (!file) throw new Error(`fixture map not found: ${name}`);
    return JSON.parse(readFileSync(file, 'utf8')) as Mapping;
}

function normalizeTimestamp(v: unknown): unknown {
    // A ticking field can never match between record and replay — canonicalize
    // to a placeholder while still asserting the value parses as a timestamp
    // (anything else passes through and DIFFs).
    if (v === null || v === undefined) return v;
    if (typeof v === 'number') return Number.isFinite(v) ? '<ts>' : v;
    if (typeof v === 'string' && !Number.isNaN(Date.parse(v))) return '<ts>';
    return v;
}

function normalizeFileUrl(v: unknown): unknown {
    if (typeof v !== 'string') return v;
    // Preserve tenant segment + object path; drop only scheme://host.
    return v.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, '');
}

function applyIds(v: unknown, mapping: Mapping | null): unknown {
    if (v === null || v === undefined) return v;
    const key = String(v);
    if (mapping && Object.prototype.hasOwnProperty.call(mapping, key)) return mapping[key];
    // Canonicalize numeric-string ids (Laravel emits numbers, TypeORM bigint
    // emits strings) without collapsing distinct identities.
    if (typeof v === 'string' && /^-?\d+$/.test(v)) return Number(v);
    return v;
}

// Server-generated surrogate keys (an INSERT's auto-increment id) have no
// stable cross-environment value. Mask only id-shaped scalars so a missing or
// non-numeric value still diffs loudly.
function maskGeneratedId(v: unknown): unknown {
    if (v === null || v === undefined) return v;
    if (typeof v === 'number') return Number.isFinite(v) ? '<generated-id>' : v;
    if (typeof v === 'string' && /^-?\d+$/.test(v)) return '<generated-id>';
    return v;
}

function applyOne(body: unknown, n: NormalizerSpec, warnings: string[]): unknown {
    const fields = n.fields ?? [];
    switch (n.rule) {
        case 'ids': {
            const mapping = n.fixtureMap ? loadMapping(n.fixtureMap) : null;
            let out = body;
            for (const f of fields) out = mapAtPath(out, f, (v) => applyIds(v, mapping));
            return out;
        }
        case 'generatedIds': {
            let out = body;
            for (const f of fields) out = mapAtPath(out, f, maskGeneratedId);
            return out;
        }
        case 'timestamps': {
            let out = body;
            for (const f of fields) out = mapAtPath(out, f, normalizeTimestamp);
            return out;
        }
        case 'fileUrls': {
            let out = body;
            for (const f of fields) out = mapAtPath(out, f, normalizeFileUrl);
            return out;
        }
        case 'tokens': {
            let out = body;
            for (const f of fields) out = mapAtPath(out, f, (v) => (v === null || v === undefined ? v : redactValue(v)));
            return out;
        }
        case 'enumValues': {
            const allowed = new Set(n.values ?? []);
            let out = body;
            for (const f of fields) {
                out = mapAtPath(out, f, (v) => (allowed.has(String(v)) ? `<enum:${[...(n.values ?? [])].sort().join('|')}>` : v));
            }
            return out;
        }
        case 'sortArraysByKey': {
            const key = n.sortBy ?? 'id';
            let out = body;
            for (const f of fields) {
                out = mapAtPath(out, f, (v) => {
                    if (!Array.isArray(v)) {
                        warnings.push(`sortArraysByKey: '${f}' is not an array`);
                        return v;
                    }
                    return [...v].sort((a, b) => {
                        const av = (a as Record<string, unknown>)?.[key];
                        const bv = (b as Record<string, unknown>)?.[key];
                        // Numeric-aware: ids canonicalize to numbers on one side
                        // and stay strings on the other; "13" < "2"
                        // lexicographically would misorder multi-digit ids
                        // (K pass 7 defect).
                        const an = Number(av);
                        const bn = Number(bv);
                        if (Number.isFinite(an) && Number.isFinite(bn) && String(av).trim() !== '' && String(bv).trim() !== '') {
                            return an < bn ? -1 : an > bn ? 1 : 0;
                        }
                        return String(av) < String(bv) ? -1 : String(av) > String(bv) ? 1 : 0;
                    });
                });
            }
            return out;
        }
        default:
            warnings.push(`unknown normalizer rule: ${n.rule as string}`);
            return body;
    }
}

export function applyNormalizers(body: unknown, spec: Spec): NormalizeOutcome {
    let out = deepClone(body);
    const warnings: string[] = [];
    for (const n of spec.normalize ?? []) out = applyOne(out, n, warnings);
    return { body: out, warnings };
}
