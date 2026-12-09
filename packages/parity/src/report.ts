// Run bookkeeping: one directory per invocation under .runs/ (gitignored),
// plus the exit-code-usable summary.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PATHS } from './paths.js';
import type { Outcome, RunSummary, SpecResult } from './types.js';

export function newRunId(): string {
    return new Date().toISOString().replace(/[:.]/g, '-');
}

export function runDir(runId: string): string {
    return join(PATHS.runs, runId);
}

export function initRun(runId: string): void {
    mkdirSync(runDir(runId), { recursive: true });
}

export function writeArtifact(runId: string, name: string, content: string): string {
    const dir = runDir(runId);
    mkdirSync(dir, { recursive: true });
    const file = join(dir, name);
    writeFileSync(file, content, 'utf8');
    return file;
}

export function counts(results: SpecResult[]): Record<Outcome, number> {
    const c: Record<Outcome, number> = { PASS: 0, DIFF: 0, SKIPPED: 0, ERROR: 0 };
    for (const r of results) c[r.outcome]++;
    return c;
}

export function writeSummary(runId: string, summary: RunSummary): string {
    writeArtifact(runId, 'summary.json', JSON.stringify(summary, null, 2));
    const lines: string[] = [];
    lines.push(`# Parity run ${summary.runId}`, '');
    lines.push(`- mode: **${summary.mode}**`);
    lines.push(`- module: ${summary.module ?? 'all'}`);
    lines.push(`- Laravel: ${summary.laravelBaseUrl}`);
    lines.push(`- Nest: ${summary.nestBaseUrl}`);
    lines.push(
        `- totals: PASS ${summary.counts.PASS} · DIFF ${summary.counts.DIFF} · SKIPPED ${summary.counts.SKIPPED} · ERROR ${summary.counts.ERROR}`,
        '',
    );
    const order: Outcome[] = ['DIFF', 'ERROR', 'SKIPPED', 'PASS'];
    for (const outcome of order) {
        const rows = summary.results.filter((r) => r.outcome === outcome);
        if (rows.length === 0) continue;
        lines.push(`## ${outcome}`);
        for (const r of rows) {
            const note = r.reason ?? r.error ?? r.diffFile ?? '';
            lines.push(`- \`${r.specId}\` ${note}`.trimEnd());
        }
        lines.push('');
    }
    if (Object.keys(summary.skippedByPhase).length > 0) {
        lines.push('## Skipped by phase (global sweep)');
        for (const [phase, ids] of Object.entries(summary.skippedByPhase)) {
            lines.push(`- \`${phase}\`: ${ids.join(', ')}`);
        }
        lines.push('', 'A phase that completes performs the global sweep: unskip every spec waiting on it.');
    }
    return writeArtifact(runId, 'summary.md', lines.join('\n'));
}

export function printSummary(summary: RunSummary, runPath: string): void {
    const c = summary.counts;
    process.stdout.write(
        `\nparity ${summary.mode}${summary.module ? ` --module=${summary.module}` : ''}: ` +
            `PASS ${c.PASS}  DIFF ${c.DIFF}  SKIPPED ${c.SKIPPED}  ERROR ${c.ERROR}\n`,
    );
    for (const r of summary.results) {
        if (r.outcome === 'PASS') continue;
        const tag = r.outcome.padEnd(7);
        const note = r.reason ?? r.error ?? (r.diffFile ? `diff -> ${r.diffFile}` : '');
        process.stdout.write(`  ${tag} ${r.specId}${note ? `  ${note}` : ''}\n`);
    }
    process.stdout.write(`report: ${runPath}/summary.md\n`);
}

export function exitCodeFor(summary: RunSummary): number {
    return summary.counts.DIFF > 0 || summary.counts.ERROR > 0 ? 1 : 0;
}
