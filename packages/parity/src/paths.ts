import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
/** packages/parity (src/..). */
export const PACKAGE_ROOT = resolve(here, '..');
/** Repo root (packages/parity/../..). */
export const REPO_ROOT = resolve(PACKAGE_ROOT, '..', '..');

export const PATHS = {
    root: REPO_ROOT,
    packageRoot: PACKAGE_ROOT,
    specs: join(PACKAGE_ROOT, 'specs'),
    fixtures: join(PACKAGE_ROOT, 'specs', 'fixtures'),
    goldens: join(PACKAGE_ROOT, 'goldens'),
    runs: join(PACKAGE_ROOT, '.runs'),
    capabilities: join(PACKAGE_ROOT, 'capabilities.json'),
    schemaAllowlist: join(PACKAGE_ROOT, 'schema-allowlist.json'),
    brunoCollection: join(REPO_ROOT, 'api', 'bruno'),
};

export function fixtureFile(name: string): string | null {
    const f = join(PATHS.fixtures, `${name}.json`);
    return existsSync(f) ? f : null;
}
