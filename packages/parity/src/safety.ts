// Safety enforcement — the plan's R1-12 normalizer rules are enforced HERE,
// in code, never by convention. A spec that tries to normalize away a real
// diff without a logged reason, or to silently mask pagination/identity, is
// rejected before it can record or replay.

import type { NormalizerSpec, Spec } from './types.js';
import { fixtureFile } from './paths.js';
import { parsePath } from './util.js';

export class SpecSafetyError extends Error {
    constructor(file: string, message: string) {
        super(`${file}: ${message}`);
        this.name = 'SpecSafetyError';
    }
}

const RULES = ['ids', 'timestamps', 'fileUrls', 'sortArraysByKey', 'tokens', 'enumValues', 'generatedIds'] as const;

/** Pagination metadata is never normalized (MASTER R1-12). */
function isForbiddenPaginationField(path: string): boolean {
    const raw = path.replace(/\?/g, '');
    const segments = raw.split('.');
    if (segments[segments.length - 1] === 'links') return true;
    if (segments.includes('links')) return true;
    const last = segments[segments.length - 1];
    const metaKeys = ['current_page', 'last_page', 'per_page', 'total', 'from', 'to'];
    return segments.includes('meta') && !!last && metaKeys.includes(last);
}

function validateNormalizer(file: string, spec: Spec, n: NormalizerSpec): void {
    if (!n.reason || n.reason.trim().length < 8) {
        throw new SpecSafetyError(
            file,
            `normalizer '${n.rule}' has no logged reason (the forbidden move: normalizing away diff without a reason)`,
        );
    }
    if (!RULES.includes(n.rule)) {
        throw new SpecSafetyError(file, `unknown normalizer rule '${n.rule}'`);
    }

    const fields = n.fields ?? [];
    if (n.rule !== 'ids' || fields.length > 0) {
        // Every rule normalizes explicit, named fields — never a whole object.
        if (fields.length === 0) {
            throw new SpecSafetyError(
                file,
                `normalizer '${n.rule}' must name explicit fields (whole-object normalization is forbidden)`,
            );
        }
    }
    // Envelope roots are whole-object masks in disguise: normalizing
    // 'data'/'meta'/… directly would rewrite everything under them.
    const ENVELOPE_ROOTS = new Set(['data', 'meta', 'links', 'errors', 'message', 'code']);
    for (const f of fields) {
        if (f.trim() === '' || f === '*' || f === 'body' || f === '.' || parsePath(f).length === 0) {
            throw new SpecSafetyError(file, `normalizer '${n.rule}' field '${f}' is not a concrete path`);
        }
        const segments = parsePath(f);
        const first = segments[0]?.key;
        if (segments.length === 1 && first !== null && first !== undefined && ENVELOPE_ROOTS.has(first)) {
            throw new SpecSafetyError(
                file,
                `normalizer '${n.rule}' targets envelope root '${f}' — normalize named leaf fields, never the whole object`,
            );
        }
        if (isForbiddenPaginationField(f)) {
            throw new SpecSafetyError(
                file,
                `normalizer '${n.rule}' targets pagination metadata '${f}' — pagination meta must never be normalized`,
            );
        }
    }

    if (n.rule === 'ids') {
        // Free-text numeric masking is forbidden: identity may only be
        // rewritten through an explicit path, optionally a stable fixture map.
        if (fields.length === 0 && !n.fixtureMap) {
            throw new SpecSafetyError(file, `normalizer 'ids' needs explicit fields and/or a fixtureMap`);
        }
        if (n.fixtureMap && !fixtureFile(n.fixtureMap)) {
            throw new SpecSafetyError(file, `normalizer 'ids' references missing fixture map '${n.fixtureMap}.json'`);
        }
    }
    if (n.rule === 'sortArraysByKey' && !/unordered/i.test(n.reason)) {
        throw new SpecSafetyError(
            file,
            `normalizer 'sortArraysByKey' is only for semantically unordered collections — its reason must say so`,
        );
    }
    if (n.rule === 'tokens' && fields.length === 0) {
        throw new SpecSafetyError(file, `normalizer 'tokens' must name the token fields (never store raw values)`);
    }
    if (n.rule === 'enumValues') {
        // Engine-specific values (queue driver names, …): every interchangeable
        // value is DECLARED, so an unexpected value still diffs loudly.
        if (!n.values || n.values.length < 2) {
            throw new SpecSafetyError(file, `normalizer 'enumValues' must declare at least two interchangeable values`);
        }
    }
}

export function validateSpecSafety(spec: Spec, file: string): void {
    if (!spec.id || !/^[a-z0-9][a-z0-9._-]*$/.test(spec.id)) {
        throw new SpecSafetyError(file, `spec id is missing or not a clean slug`);
    }
    if (!spec.module || !/^[a-z0-9-]+$/.test(spec.module)) {
        throw new SpecSafetyError(file, `spec module is missing or invalid`);
    }
    const hasRequest = !!spec.request;
    const hasCaptures = Array.isArray(spec.captures) && spec.captures.length > 0;
    if (hasRequest === hasCaptures) {
        throw new SpecSafetyError(file, `spec must define exactly one of 'request' or non-empty 'captures'`);
    }

    const normalizers = spec.normalize ?? [];
    if (normalizers.length > 0) {
        if (!spec.notes || spec.notes.trim().length === 0) {
            throw new SpecSafetyError(
                file,
                `spec uses normalizers but has no 'notes' — every normalization must be logged`,
            );
        }
        for (const n of normalizers) {
            validateNormalizer(file, spec, n);
            // The reason must be traceable to the spec's notes.
            if (!spec.notes.toLowerCase().includes(n.rule.toLowerCase())) {
                throw new SpecSafetyError(
                    file,
                    `spec 'notes' must reference the '${n.rule}' normalization it opts into`,
                );
            }
        }
    }

    if (spec.auth?.mode === 'machine' && (!spec.auth.abilities || spec.auth.abilities.length === 0)) {
        throw new SpecSafetyError(file, `machine auth requires at least one ability`);
    }
    if (spec.binary && !['sha256', 'decoded', 'structure'].includes(spec.binary.compare)) {
        throw new SpecSafetyError(file, `binary.compare must be sha256|decoded|structure`);
    }
}
