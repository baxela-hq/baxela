// Record mode — capture Laravel responses into the committed golden store.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PATHS } from './paths.js';
import { config } from './config.js';
import { resolveBase, send } from './http.js';
import { buildGoldenResponse } from './diff.js';
import type { ResolvedSpec } from './loader.js';
import type { Golden, GoldenResponse, RequestSpec, SpecResult } from './types.js';

export function goldenFile(module: string, id: string): string {
    return join(PATHS.goldens, module, `${id}.json`);
}

export function captureList(spec: ResolvedSpec['spec']): Array<{ name: string; request: RequestSpec }> {
    if (spec.request) return [{ name: 'default', request: spec.request }];
    return (spec.captures ?? []).map((c) => ({ name: c.name, request: c.request }));
}

export async function recordSpecs(resolved: ResolvedSpec[]): Promise<SpecResult[]> {
    const results: SpecResult[] = [];
    const base = resolveBase('laravel');

    for (const r of resolved) {
        const spec = r.spec;
        const started = Date.now();
        if (r.status === 'skipped') {
            results.push({ specId: spec.id, module: spec.module, outcome: 'SKIPPED', reason: r.skipReason, durationMs: 0 });
            continue;
        }
        try {
            const responses: GoldenResponse[] = [];
            for (const cap of captureList(spec)) {
                const res = await send(base, cap.request, spec.auth);
                responses.push(buildGoldenResponse(cap.name, cap.request, spec.auth?.mode ?? 'none', res, spec));
            }
            const golden: Golden = {
                specId: spec.id,
                module: spec.module,
                recordedAt: new Date().toISOString(),
                laravelBaseUrl: config.laravelBaseUrl,
                responses,
            };
            const file = goldenFile(spec.module, spec.id);
            mkdirSync(join(PATHS.goldens, spec.module), { recursive: true });
            writeFileSync(file, JSON.stringify(golden, null, 2) + '\n', 'utf8');
            results.push({ specId: spec.id, module: spec.module, outcome: 'PASS', durationMs: Date.now() - started });
        } catch (err) {
            results.push({
                specId: spec.id,
                module: spec.module,
                outcome: 'ERROR',
                error: err instanceof Error ? err.message : String(err),
                durationMs: Date.now() - started,
            });
        }
    }
    return results;
}
