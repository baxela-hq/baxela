// parity:schema — the expanded DDL gate. Compares the Laravel dev DB
// (baxela_backend) against the Nest DB (baxela_nest) across tables, columns,
// FKs, indexes (with partial predicates), CHECKs, triggers + trigger
// functions, sequences + ownership, enum types and views/functions. Objects
// excused by schema-allowlist.json are reported (accepted divergence) but do
// not fail; everything else does — including a dropped trigger when the
// tables and columns still match.

import { config } from '../config.js';
import { compareSchemas, type Finding } from './compare.js';
import { introspect } from './introspect.js';
import {
    entryKey,
    inferFunctionReason,
    inferReason,
    loadAllowlist,
    makeAllowLookup,
    saveAllowlist,
    type AllowEntry,
    type Allowlist,
} from './allowlist.js';

function mergeEntries(base: Allowlist, add: AllowEntry[]): void {
    const map = new Map(base.entries.map((e) => [entryKey(e.kind, e.name), e]));
    for (const e of add) map.set(entryKey(e.kind, e.name), e);
    base.entries = [...map.values()].sort((a, b) => entryKey(a.kind, a.name).localeCompare(entryKey(b.kind, b.name)));
}

function printFindings(label: string, findings: Finding[], limit = 40): void {
    if (findings.length === 0) return;
    process.stdout.write(`\n${label} (${findings.length}):\n`);
    for (const f of findings.slice(0, limit)) {
        const detail = f.detail ? `  ${f.detail}` : '';
        process.stdout.write(`  ${f.status.padEnd(8)} ${f.kind}:${f.name}${detail}\n`);
    }
    if (findings.length > limit) process.stdout.write(`  … and ${findings.length - limit} more\n`);
}

export async function runSchemaGate(opts: { update?: boolean; quiet?: boolean }): Promise<number> {
    const list = loadAllowlist();
    const laravel = await introspect(config.db.laravelDatabase);
    const nest = await introspect(config.db.nestDatabase);

    let findings = compareSchemas(laravel, nest, makeAllowLookup(list));
    let failing = findings.filter((f) => !f.allowed);

    if (opts.update) {
        // First excuse whole not-yet-ported tables (cascade handles their
        // columns/indexes/constraints/triggers/sequences).
        const tableEntries: AllowEntry[] = failing
            .filter((f) => f.kind === 'table' && f.status === 'MISSING')
            .map((f) => ({ kind: 'table', name: f.name, status: 'not_ported', reason: inferReason(f.name) }));
        mergeEntries(list, tableEntries);

        // Whatever still fails on already-ported objects is a real divergence
        // G is surfacing — record it loudly, never silently. Reasons carry the
        // finding's context (kind + table + detail); a bare label with no
        // substance is hand-waving and fails review.
        findings = compareSchemas(laravel, nest, makeAllowLookup(list));
        failing = findings.filter((f) => !f.allowed);
        const functionEntries: AllowEntry[] = failing
            .filter((f) => f.kind === 'function')
            .map(
                (f): AllowEntry => ({
                    kind: f.kind,
                    name: f.name,
                    status: 'not_ported',
                    reason:
                        inferFunctionReason(f.name) ??
                        `Function ${f.name} exists in Laravel only; owning phase not yet ported`,
                }),
            );
        mergeEntries(list, functionEntries);
        findings = compareSchemas(laravel, nest, makeAllowLookup(list));
        failing = findings.filter((f) => !f.allowed);
        const divergenceEntries: AllowEntry[] = failing.map((f) => ({
            kind: f.kind,
            name: f.name,
            status: 'accepted_divergence',
            reason:
                f.status === 'MISSING'
                    ? `${f.kind} exists in Laravel (baxela_backend) but not in Nest on already-ported table ${f.table ?? '(no table)'}${f.detail ? `; ${f.detail}` : ''}`
                    : `${f.status === 'EXTRA' ? 'Nest-only object' : 'Definition mismatch'} on already-ported ${f.kind} ${f.table ? `${f.table}.` : ''}${f.name}${f.detail ? `; ${f.detail}` : ''}`,
        }));
        mergeEntries(list, divergenceEntries);
        saveAllowlist(list);
        findings = compareSchemas(laravel, nest, makeAllowLookup(list));
        failing = findings.filter((f) => !f.allowed);
        process.stdout.write(`parity:schema allow-list updated -> ${config.db.nestDatabase} vs ${config.db.laravelDatabase}\n`);
    }

    const accepted = findings.filter((f) => f.allowed && f.allowStatus === 'accepted_divergence');
    const notPorted = findings.filter((f) => f.allowed && f.allowStatus === 'not_ported');
    const triggerFindings = findings.filter((f) => f.kind === 'trigger');

    if (!opts.quiet) {
        process.stdout.write(
            `\nparity:schema  laravel=${config.db.laravelDatabase}  nest=${config.db.nestDatabase}\n` +
                `  tables: ${laravel.tables.size} laravel / ${nest.tables.size} nest\n` +
                `  findings: ${findings.length} (not-ported-allowed ${notPorted.length}, accepted-divergence ${accepted.length}, FAILING ${failing.length})\n` +
                `  triggers compared: ${triggerFindings.length} finding(s)\n`,
        );
        printFindings('ACCEPTED DIVERGENCES (real differences, owner review pending)', accepted, 20);
        printFindings('FAILING', failing, 60);
    }

    if (failing.length > 0) {
        process.stdout.write(`\nschema gate FAILED: ${failing.length} unexplained difference(s).\n`);
        return 1;
    }
    if (!opts.quiet) process.stdout.write(`\nschema gate PASSED: every difference is allow-listed with a reason.\n`);
    return 0;
}
