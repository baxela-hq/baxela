// Deterministic fixture lifecycle. Every run starts from seeded state: Nest
// is (re)seeded on demand; the Laravel dev DB is NEVER touched unless the
// owner explicitly opts in (it is the oracle and must not be wiped).

import { spawnSync } from 'node:child_process';
import { config } from './config.js';
import type { ResolvedSpec } from './loader.js';

export function wantsReseed(): boolean {
    return process.env['PARITY_RESEED'] === '1';
}

/**
 * Reseed the Nest database before replay. Idempotent upserts (reference
 * seeds are prod-safe) mean this never depends on previous-run residue.
 */
export function reseedNest(): void {
    if (!wantsReseed()) return;
    process.stdout.write(`parity: reseeding Nest (${config.nestSeedCommand})…\n`);
    const res = spawnSync(config.nestSeedCommand, {
        shell: true,
        stdio: 'inherit',
        cwd: config.brunoCollection.replace(/\/api\/bruno$/, ''),
    });
    if (res.status !== 0) throw new Error(`Nest reseed failed with status ${res.status ?? 'null'}`);
}

/**
 * Guard: recording must never reseed/wipe the Laravel dev DB without asking.
 * There is no code path here that does so — this exists to make the rule
 * explicit and to fail loudly if a spec ever requests a Laravel-side reset.
 */
export function assertLaravelUntouched(specs: ResolvedSpec[]): void {
    const touching = specs.filter((s) => s.status === 'ready' && (s.spec.seedFixtures ?? []).some((f) => f.startsWith('laravel:')));
    if (touching.length > 0 && !config.allowLaravelReseed) {
        throw new Error(
            `refusing to run: ${touching.length} spec(s) request a Laravel-side fixture reset. ` +
                `The Laravel dev DB is the oracle and is never reseeded without the owner's say-so ` +
                `(set PARITY_ALLOW_LARAVEL_RESEED=1 only if explicitly authorized).`,
        );
    }
}
