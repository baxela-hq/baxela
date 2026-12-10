// Replay mode — send the recorded requests to Nest and diff each response
// against its golden.

import { existsSync, readFileSync } from 'node:fs';
import { resolveBase, send } from './http.js';
import { diffResponse } from './diff.js';
import { goldenFile, captureList } from './record.js';
import { writeArtifact } from './report.js';
import type { ResolvedSpec } from './loader.js';
import type { Golden, SpecResult } from './types.js';

export async function replaySpecs(resolved: ResolvedSpec[], runId: string): Promise<SpecResult[]> {
    const results: SpecResult[] = [];
    const base = resolveBase('nest');

    for (const r of resolved) {
        const spec = r.spec;
        const started = Date.now();
        if (r.status === 'skipped') {
            results.push({ specId: spec.id, module: spec.module, outcome: 'SKIPPED', reason: r.skipReason, durationMs: 0 });
            continue;
        }
        const file = goldenFile(spec.module, spec.id);
        if (!existsSync(file)) {
            results.push({
                specId: spec.id,
                module: spec.module,
                outcome: 'ERROR',
                error: `no golden recorded (run: pnpm parity:record --module=${spec.module})`,
                durationMs: Date.now() - started,
            });
            continue;
        }

        try {
            const golden = JSON.parse(readFileSync(file, 'utf8')) as Golden;
            const captures = captureList(spec);
            if (golden.responses.length !== captures.length) {
                throw new Error(`golden has ${golden.responses.length} responses but spec defines ${captures.length} captures`);
            }

            let diffText = '';
            const captureOutcomes: Array<{ name: string; outcome: 'PASS' | 'DIFF' }> = [];
            const expected: unknown[] = [];
            const actual: unknown[] = [];

            for (const gold of golden.responses) {
                // Replay the *golden's* recorded request — the committed
                // contract, not a possibly-edited spec.
                const res = await send(base, gold.request, spec.auth);
                const d = diffResponse(spec, gold, res);
                if (!d.equal) diffText += `\n### capture ${gold.name}\n${d.diff}`;
                captureOutcomes.push({ name: gold.name, outcome: d.equal ? 'PASS' : 'DIFF' });
                expected.push(d.expected);
                actual.push(d.actual);
            }

            if (diffText.length > 0) {
                writeArtifact(runId, `${spec.id}.expected.json`, JSON.stringify(expected, null, 2));
                writeArtifact(runId, `${spec.id}.actual.json`, JSON.stringify(actual, null, 2));
                const diffFile = writeArtifact(runId, `${spec.id}.diff.txt`, diffText.trimStart());
                results.push({
                    specId: spec.id,
                    module: spec.module,
                    outcome: 'DIFF',
                    captures: captureOutcomes,
                    diffFile,
                    durationMs: Date.now() - started,
                });
            } else {
                results.push({
                    specId: spec.id,
                    module: spec.module,
                    outcome: 'PASS',
                    captures: captureOutcomes,
                    durationMs: Date.now() - started,
                });
            }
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
