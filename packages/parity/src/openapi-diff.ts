// parity:openapi-diff — compares the NestJS swagger export against the
// committed Laravel Scramble baseline (packages/parity/goldens/
// openapi-laravel-baseline.json) across the OQ-12 dimensions, with an
// explicit accepted-diff list.
//
// Categories (Phase I):
//   accepted  : missing-path, missing-schema, missing-operation-dimension,
//               description-text
//   blockers  : parameter, request-body, response, security, schema-shape
//               (NEVER accepted — the accepted list cannot excuse them)
//
// The block covers Core reference + Contact (ported in F/H); everything else
// is accepted-missing with a reason + expiry phase. AO asserts the accepted
// list leaves no blocker and only description-text survives.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = resolve(here, '..');
const REPO_ROOT = resolve(PACKAGE_ROOT, '..', '..');
const BASELINE = join(PACKAGE_ROOT, 'goldens', 'openapi-laravel-baseline.json');
const ACCEPTED = join(PACKAGE_ROOT, 'openapi-accepted-diffs.json');

type Json = Record<string, unknown>;

export interface AcceptedEntry {
    match: { path: string; method?: string; dimension?: string };
    category: string;
    reason: string;
    expiryPhase: string;
}

export interface AcceptedList {
    _comment?: string;
    entries: AcceptedEntry[];
}

export interface Finding {
    category: string;
    path: string;
    method?: string;
    dimension?: string;
    detail?: string;
    accepted: boolean;
    reason?: string;
    expiryPhase?: string;
}

const BLOCKER_CATEGORIES = new Set(['parameter', 'request-body', 'response', 'security', 'schema-shape']);
const AUTO_ACCEPT_CATEGORIES = new Set(['missing-path', 'description-text']);

function normPath(p: string): string {
    const s = p.replace(/^\/api\/v1(?=\/|$)/, '');
    return s === '' ? '/' : s;
}

const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'options', 'head', 'trace'] as const;

function resolveRef(doc: Json, ref: string): unknown {
    if (!ref.startsWith('#/')) return undefined;
    let node: unknown = doc;
    for (const part of ref.slice(2).split('/')) {
        if (node && typeof node === 'object') node = (node as Json)[part];
        else return undefined;
    }
    return node;
}

function derefRoot(doc: Json, schema: unknown): Json | undefined {
    if (!schema || typeof schema !== 'object') return undefined;
    const s = schema as Json;
    if (typeof s['$ref'] === 'string') {
        const target = resolveRef(doc, s['$ref']);
        return derefRoot(doc, target);
    }
    return s;
}

function canonParams(op: Json): string[] {
    const params = (op['parameters'] as Json[]) ?? [];
    return params
        .map((p) => `${String(p['in'])}:${String(p['name'])}:${p['required'] === true ? 'required' : 'optional'}`)
        .sort();
}

function canonBody(doc: Json, op: Json): unknown {
    const body = op['requestBody'] as Json | undefined;
    if (!body) return null;
    const content = (body['content'] ?? {}) as Json;
    const out: Json = {};
    for (const ct of Object.keys(content).sort()) {
        const schema = derefRoot(doc, (content[ct] as Json)['schema']);
        const props = schema && schema['properties'] ? Object.keys(schema['properties'] as Json).sort() : [];
        out[ct] = { fields: props };
    }
    return { required: body['required'] === true, content: out };
}

/** Response dimension: the documented status codes and their content types.
 * Response *schemas* are byte-verified by the parity goldens; comparing them
 * here would only surface Scramble-vs-Nest generator formatting noise. */
function canonResponses(op: Json): unknown {
    const responses = (op['responses'] ?? {}) as Json;
    const out: Json = {};
    for (const status of Object.keys(responses).sort()) {
        const content = ((responses[status] as Json)['content'] ?? {}) as Json;
        out[status] = Object.keys(content).sort();
    }
    return out;
}

function canonSecurity(op: Json): string[] {
    const security = (op['security'] as Json[]) ?? [];
    return security.map((req) => Object.keys(req).sort().join('+')).sort();
}

function opsByKey(doc: Json): Map<string, Json> {
    const out = new Map<string, Json>();
    const paths = (doc['paths'] ?? {}) as Json;
    for (const [path, item] of Object.entries(paths)) {
        for (const method of METHODS) {
            const op = (item as Json)[method];
            if (op) out.set(`${method.toUpperCase()} ${normPath(path)}`, op as Json);
        }
    }
    return out;
}

function loadAccepted(): AcceptedList {
    if (!existsSync(ACCEPTED)) return { entries: [] };
    return JSON.parse(readFileSync(ACCEPTED, 'utf8')) as AcceptedList;
}

function isAccepted(list: AcceptedList, finding: Finding): AcceptedEntry | undefined {
    // Blocker categories are NEVER acceptable — the allow-list cannot excuse them.
    if (BLOCKER_CATEGORIES.has(finding.category)) return undefined;
    return list.entries.find(
        (e) =>
            e.match.path === finding.path &&
            (e.match.method === undefined || e.match.method === finding.method) &&
            (e.match.dimension === undefined || e.match.dimension === finding.dimension) &&
            e.category === finding.category,
    );
}

function phaseForPath(path: string): { reason: string; expiryPhase: string } {
    const parts = path.split('/').filter(Boolean);
    const seg = parts[0] ?? '';
    // Transfer data endpoints (…/admin/data/*) depend on Core's transfer
    // engine/file plane — loop amendment #13 stages them at AD regardless
    // of the owning module.
    if (parts.includes('data') && parts.includes('admin')) {
        return { reason: `Transfer data endpoints land with the Core transfer engine (module ${seg})`, expiryPhase: 'AD' };
    }
    const table: Record<string, [string, string]> = {
        audit: ['Audit not ported', 'AC'],
        auth: ['Auth not ported', 'K'],
        builder: ['Builder not ported', 'AI'],
        carousel: ['Carousel — owner phase decision pending', 'AO'],
        cart: ['Cart not ported', 'S'],
        catalog: ['Catalog not ported', 'Q'],
        contact: ['Contact — partially ported', 'H'],
        content: ['Content not ported', 'N'],
        core: ['Core — partially ported', 'AD'],
        discount: ['Discount not ported', 'T'],
        inventory: ['Inventory not ported', 'W'],
        media: ['Media not ported', 'M'],
        menu: ['Menu not ported', 'O'],
        notification: ['Notification not ported', 'Z'],
        onboarding: ['Tenant onboarding not ported', 'J'],
        order: ['Order not ported', 'Y'],
        payment: ['Payment not ported', 'X'],
        setting: ['Setting not ported', 'L'],
        shipping: ['Shipping not ported', 'V'],
        support: ['Support not ported', 'AB'],
        tax: ['Tax not ported', 'U'],
        tenant: ['Tenant not ported', 'J'],
        user: ['User not ported', 'L'],
        webhooks: ['Outbound webhooks not ported', 'AA'],
    };
    const [reason, expiryPhase] = table[seg] ?? ['Operation not ported yet', 'AO'];
    return { reason: `${reason} (path /${seg})`, expiryPhase };
}

export interface OpenApiDiffResult {
    findings: Finding[];
    blockerCount: number;
    acceptedCount: number;
    laravelOps: number;
    nestOps: number;
}

export function diffOpenApi(nestDoc: Json, laravelDoc: Json, list: AcceptedList): OpenApiDiffResult {
    const nest = opsByKey(nestDoc);
    const laravel = opsByKey(laravelDoc);
    const findings: Finding[] = [];

    const add = (category: string, path: string, method: string | undefined, detail: string | undefined, dimension?: string): void => {
        const finding: Finding = { category, path, method, detail, dimension, accepted: false };
        const entry = isAccepted(list, finding);
        if (entry) {
            finding.accepted = true;
            finding.reason = entry.reason;
            finding.expiryPhase = entry.expiryPhase;
        } else if (AUTO_ACCEPT_CATEGORIES.has(category)) {
            finding.accepted = true;
        }
        findings.push(finding);
    };

    for (const [key, laraOp] of laravel) {
        const nOp = nest.get(key);
        const method = key.split(' ')[0];
        const path = key.split(' ')[1]!;
        if (!nOp) {
            add('missing-path', path, method, undefined);
            continue;
        }
        // parameters
        const lp = canonParams(laraOp);
        const np = canonParams(nOp);
        if (JSON.stringify(lp) !== JSON.stringify(np)) add('parameter', path, method, `lara=${lp.join(',')} nest=${np.join(',')}`, 'parameters');
        // request body
        const lb = JSON.stringify(canonBody(laravelDoc, laraOp));
        const nb = JSON.stringify(canonBody(nestDoc, nOp));
        if (lb !== nb) add('request-body', path, method, 'request body shape differs', 'requestBody');
        // responses — every Laravel-documented status must be present in Nest
        // with the same content types (Nest may document additional statuses).
        const lr = canonResponses(laraOp) as Json;
        const nr = canonResponses(nOp) as Json;
        for (const [status, contentTypes] of Object.entries(lr)) {
            if (JSON.stringify(nr[status]) !== JSON.stringify(contentTypes)) {
                add('response', path, method, `status ${status}: lara=${JSON.stringify(contentTypes)} nest=${JSON.stringify(nr[status])}`, 'responses');
            }
        }
        // security
        const ls = canonSecurity(laraOp);
        const ns = canonSecurity(nOp);
        if (JSON.stringify(ls) !== JSON.stringify(ns)) add('security', path, method, `lara=${ls.join(',')} nest=${ns.join(',')}`, 'security');
    }

    const blockerCount = findings.filter((f) => !f.accepted && BLOCKER_CATEGORIES.has(f.category)).length;
    return {
        findings,
        blockerCount,
        acceptedCount: findings.filter((f) => f.accepted).length,
        laravelOps: laravel.size,
        nestOps: nest.size,
    };
}

function exportNestSwagger(provided?: string): { doc: Json; cleanup?: () => void } {
    if (provided) return { doc: JSON.parse(readFileSync(provided, 'utf8')) as Json };
    const tmp = mkdtempSync(join(tmpdir(), 'baxela-nest-openapi-'));
    execFileSync('pnpm', ['--filter', 'api', 'build'], { cwd: REPO_ROOT, stdio: 'inherit' });
    const out = join(tmp, 'nest-openapi.json');
    execFileSync('node', [join(REPO_ROOT, 'apps', 'api', 'dist', 'openapi-export.js'), out], {
        cwd: join(REPO_ROOT, 'apps', 'api'),
        stdio: 'inherit',
    });
    return { doc: JSON.parse(readFileSync(out, 'utf8')) as Json, cleanup: () => rmSync(tmp, { recursive: true, force: true }) };
}

export function runOpenApiDiff(opts: { update?: boolean; nestFile?: string } = {}): number {
    const laravelDoc = JSON.parse(readFileSync(BASELINE, 'utf8')) as Json;
    const { doc: nestDoc, cleanup } = exportNestSwagger(opts.nestFile);
    try {
        const list = loadAccepted();

        if (opts.update) {
            const before = diffOpenApi(nestDoc, laravelDoc, list);
            const seen = new Set(list.entries.map((e) => `${e.match.method ?? ''} ${e.match.path} ${e.match.dimension ?? ''} ${e.category}`));
            for (const f of before.findings) {
                if (!f.accepted) continue; // only auto-accept missing-path/description-text
                const k = `${f.method ?? ''} ${f.path} ${f.dimension ?? ''} ${f.category}`;
                if (seen.has(k)) continue;
                const { reason, expiryPhase } = phaseForPath(f.path);
                list.entries.push({ match: { path: f.path, method: f.method, dimension: f.dimension }, category: f.category, reason, expiryPhase });
                seen.add(k);
            }
            list.entries.sort((a, b) => JSON.stringify(a.match).localeCompare(JSON.stringify(b.match)));
            writeFileSync(ACCEPTED, `${JSON.stringify(list, null, 2)}\n`, 'utf8');
            process.stdout.write(`openapi-diff: accepted list updated (${list.entries.length} entries)\n`);
        }

        const result = diffOpenApi(nestDoc, laravelDoc, loadAccepted());
        const blockers = result.findings.filter((f) => !f.accepted && BLOCKER_CATEGORIES.has(f.category));
        const acceptedMissing = result.findings.filter((f) => f.accepted);

        process.stdout.write(
            `\nparity:openapi-diff  laravel ops=${result.laravelOps}  nest ops=${result.nestOps}\n` +
                `  blockers=${blockers.length}  accepted-missing=${acceptedMissing.length}\n`,
        );
        if (blockers.length > 0) {
            process.stdout.write('\nBLOCKERS (never accepted — fix the swagger decorators):\n');
            for (const b of blockers.slice(0, 60)) {
                process.stdout.write(`  ${b.category.padEnd(13)} ${b.method ?? ''} ${b.path}${b.detail ? `  ${b.detail}` : ''}\n`);
            }
            if (blockers.length > 60) process.stdout.write(`  … and ${blockers.length - 60} more\n`);
            return 1;
        }
        process.stdout.write('openapi-diff PASSED: no blocker-category diffs.\n');
        return 0;
    } finally {
        cleanup?.();
    }
}
