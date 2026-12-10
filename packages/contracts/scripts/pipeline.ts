// The codegen pipeline shared by `gen` and `check`.
//
// Steps: compile apps/api (the exporter needs tsc's decorator metadata) →
// boot it in a scratch process to export the OpenAPI JSON → canonicalize →
// openapi-typescript → prepend a manifest header (swagger SHA-256 + generator
// version). No timestamps: two runs must produce byte-identical output.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const here = dirname(fileURLToPath(import.meta.url));
export const CONTRACTS_ROOT = resolve(here, '..');
const REPO_ROOT = resolve(CONTRACTS_ROOT, '..', '..');
const API_ROOT = join(REPO_ROOT, 'apps', 'api');
export const GENERATED_FILE = join(CONTRACTS_ROOT, 'src', 'generated', 'api-types.ts');

export interface Generated {
    content: string;
    hash: string;
    generator: string;
}

function generatorVersion(): string {
    const pkg = join(CONTRACTS_ROOT, 'node_modules', 'openapi-typescript', 'package.json');
    if (existsSync(pkg)) return (JSON.parse(readFileSync(pkg, 'utf8')) as { version: string }).version;
    return 'unknown';
}

function sortKeys(o: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
}

/** Stable key order so two runs produce identical bytes regardless of the
 * order the Nest app registered routes/schemas in. */
function canonicalize(doc: Record<string, unknown>): Record<string, unknown> {
    const out = { ...doc };
    const paths = out['paths'];
    if (paths && typeof paths === 'object') out['paths'] = sortKeys(paths as Record<string, unknown>);
    const components = out['components'];
    if (components && typeof components === 'object') {
        const c = components as Record<string, unknown>;
        if (c['schemas'] && typeof c['schemas'] === 'object') {
            out['components'] = { ...c, schemas: sortKeys(c['schemas'] as Record<string, unknown>) };
        }
    }
    return out;
}

export async function generate(): Promise<Generated> {
    const tmp = mkdtempSync(join(tmpdir(), 'baxela-openapi-'));
    try {
        // 1. Compile the API so the exporter runs from dist (decorator metadata).
        //    In turbo, api#build has already run; this keeps `gen` standalone.
        execFileSync('pnpm', ['--filter', 'api', 'build'], { cwd: REPO_ROOT, stdio: 'inherit' });
        // 2. Boot the app in a scratch process and export the OpenAPI JSON.
        const swaggerJson = join(tmp, 'openapi.json');
        execFileSync('node', [join(API_ROOT, 'dist', 'openapi-export.js'), swaggerJson], {
            cwd: API_ROOT,
            stdio: 'inherit',
        });

        const raw = readFileSync(swaggerJson, 'utf8');
        const hash = createHash('sha256').update(raw).digest('hex');
        const document = canonicalize(JSON.parse(raw) as Record<string, unknown>);

        // 3. Generate the TypeScript types.
        const ast = await openapiTS(document as never);
        const body = astToString(ast);
        const generator = generatorVersion();

        const header =
            '/**\n' +
            ' * AUTO-GENERATED FILE — DO NOT EDIT.\n' +
            ' * Source: NestJS swagger export (apps/api).\n' +
            ` * Swagger SHA-256: ${hash}\n` +
            ` * Generator: openapi-typescript@${generator}\n` +
            ' * Regenerate: pnpm --filter @baxela/contracts gen\n' +
            ' */\n';

        return { content: header + body, hash, generator };
    } finally {
        rmSync(tmp, { recursive: true, force: true });
    }
}
