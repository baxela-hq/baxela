// Orchestration: load → (record | replay) → report. Both record and replay
// include skipped-with-report specs and the per-phase sweep so a stale skip
// can never hide.

import { config } from './config.js';
import { loadSpecs, sweepSkips } from './loader.js';
import { recordSpecs } from './record.js';
import { replaySpecs } from './replay.js';
import { assertLaravelUntouched, reseedNest } from './fixtures.js';
import { counts, exitCodeFor, initRun, newRunId, printSummary, runDir, writeSummary } from './report.js';
import type { RunSummary, SpecResult } from './types.js';

export interface RunOptions {
    module?: string;
    specId?: string;
}

export async function runHarness(mode: 'record' | 'replay' | 'check', opts: RunOptions): Promise<number> {
    const runId = newRunId();
    const startedAt = new Date().toISOString();
    initRun(runId);

    const resolved = loadSpecs({ module: opts.module, specId: opts.specId });
    assertLaravelUntouched(resolved);
    const skippedByPhase = sweepSkips(resolved);

    let results: SpecResult[];
    if (mode === 'record') {
        results = await recordSpecs(resolved);
    } else {
        reseedNest();
        results = await replaySpecs(resolved, runId);
    }

    const summary: RunSummary = {
        runId,
        startedAt,
        finishedAt: new Date().toISOString(),
        laravelBaseUrl: config.laravelBaseUrl,
        nestBaseUrl: config.nestBaseUrl,
        mode,
        module: opts.module ?? null,
        counts: counts(results),
        results,
        skippedByPhase,
    };
    writeSummary(runId, summary);
    printSummary(summary, runDir(runId));
    return exitCodeFor(summary);
}
