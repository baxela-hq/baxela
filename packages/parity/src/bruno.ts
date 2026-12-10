// parity:bruno — module-tagged Bruno smoke run (goldens stay authoritative).
// The collection is the existing api/bruno tree, tagged by module folder.
// If the Bruno CLI (`bru`) is not installed we skip loudly rather than fail
// the phase — the parity goldens, not Bruno, are the contract.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PATHS } from './paths.js';
import { config } from './config.js';

function titleCase(s: string): string {
    return s.length === 0 ? s : s[0]!.toUpperCase() + s.slice(1);
}

export function runBruno(module: string): number {
    const candidates = [join(PATHS.brunoCollection, titleCase(module)), join(PATHS.brunoCollection, module)];
    const folder = candidates.find((c) => existsSync(c));
    if (!folder) {
        process.stdout.write(`parity:bruno: no collection folder for module '${module}' under ${config.brunoCollection}\n`);
        return 1;
    }
    const which = spawnSync('sh', ['-lc', 'command -v bru'], { encoding: 'utf8' });
    const bru = (which.stdout ?? '').trim();
    if (!bru) {
        process.stdout.write(
            `parity:bruno SKIPPED: Bruno CLI 'bru' not installed (collection: ${folder}). ` +
                `Goldens remain authoritative; install @usebruno/cli to run the smoke set.\n`,
        );
        return 0;
    }
    const env = process.env['NEST_BASE_URL'] ?? config.nestBaseUrl;
    process.stdout.write(`parity:bruno: bru run ${folder} (baseUrl=${env})\n`);
    const res = spawnSync(bru, ['run', folder, '--env', 'local', '--env-var', `baseUrl=${env}`], { stdio: 'inherit' });
    return res.status ?? 1;
}