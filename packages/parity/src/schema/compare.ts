import type { ColumnSig, DbSchema } from './introspect.js';
import type { AllowLookup, AllowStatus } from './allowlist.js';

export type FindingKind =
    | 'table'
    | 'column'
    | 'index'
    | 'check'
    | 'fk'
    | 'trigger'
    | 'function'
    | 'sequence'
    | 'enum'
    | 'view';

export type FindingStatus = 'MISSING' | 'EXTRA' | 'MISMATCH';

export interface Finding {
    kind: FindingKind;
    name: string;
    table?: string;
    status: FindingStatus;
    detail?: string;
    allowed: boolean;
    allowStatus?: AllowStatus;
    reason?: string;
}

function colSig(c: ColumnSig): string {
    return `${c.type} ${c.nullable ? 'NULL' : 'NOT NULL'} default=${c.default || '-'}`;
}

export function compareSchemas(laravel: DbSchema, nest: DbSchema, lookup: AllowLookup): Finding[] {
    const findings: Finding[] = [];
    const add = (
        kind: FindingKind,
        name: string,
        status: FindingStatus,
        table?: string,
        detail?: string,
    ): void => {
        const entry = lookup(kind, name, table);
        findings.push({ kind, name, table, status, detail, allowed: !!entry, allowStatus: entry?.status, reason: entry?.reason });
    };

    // Tables + columns.
    const nestCols = new Map(nest.columns.map((c) => [`${c.table}.${c.name}`, c]));
    const laraCols = new Map(laravel.columns.map((c) => [`${c.table}.${c.name}`, c]));
    for (const t of laravel.tables) if (!nest.tables.has(t)) add('table', t, 'MISSING');
    for (const t of nest.tables) if (!laravel.tables.has(t)) add('table', t, 'EXTRA');
    for (const c of laravel.columns) {
        const key = `${c.table}.${c.name}`;
        const n = nestCols.get(key);
        if (!n) add('column', key, 'MISSING', c.table);
        else if (colSig(c) !== colSig(n)) add('column', key, 'MISMATCH', c.table, `lara={${colSig(c)}} nest={${colSig(n)}}`);
    }
    for (const c of nest.columns) {
        const key = `${c.table}.${c.name}`;
        if (!laraCols.has(key)) add('column', key, 'EXTRA', c.table);
    }

    // Keyed object maps (index/check/fk/trigger) compare by name + definition.
    const keyedPairs: Array<[FindingKind, Map<string, { table: string; def: string }>, Map<string, { table: string; def: string }>]> = [
        ['index', laravel.indexes, nest.indexes],
        ['check', laravel.checks, nest.checks],
        ['fk', laravel.fks, nest.fks],
        ['trigger', laravel.triggers, nest.triggers],
    ];
    for (const [kind, lara, nestMap] of keyedPairs) {
        for (const [name, entry] of lara) {
            const n = nestMap.get(name);
            if (!n) add(kind, name, 'MISSING', entry.table);
            else if (entry.def !== n.def) add(kind, name, 'MISMATCH', entry.table, `lara={${entry.def}} nest={${n.def}}`);
        }
        for (const [name, entry] of nestMap) {
            if (!lara.has(name)) add(kind, name, 'EXTRA', entry.table);
        }
    }

    // Functions.
    for (const [name, entry] of laravel.functions) {
        const n = nest.functions.get(name);
        const laraSig = `${entry.args}|${entry.src}`;
        if (!n) add('function', name, 'MISSING');
        else if (laraSig !== `${n.args}|${n.src}`) add('function', name, 'MISMATCH', undefined, `lara={${laraSig}} nest={${n.args}|${n.src}}`);
    }
    for (const name of nest.functions.keys()) if (!laravel.functions.has(name)) add('function', name, 'EXTRA');

    // Sequences (+ ownership). The owning table lets a not-ported table
    // cascade to its sequence, keeping the allow-list table-level.
    for (const [name, entry] of laravel.sequences) {
        const n = nest.sequences.get(name);
        const table = entry.ownedBy?.split('.')[0];
        if (!n) add('sequence', name, 'MISSING', table);
        else if ((entry.ownedBy ?? null) !== (n.ownedBy ?? null)) {
            add('sequence', name, 'MISMATCH', table, `lara.ownedBy=${entry.ownedBy} nest.ownedBy=${n.ownedBy}`);
        }
    }
    for (const [name, entry] of nest.sequences) {
        if (!laravel.sequences.has(name)) add('sequence', name, 'EXTRA', entry.ownedBy?.split('.')[0]);
    }

    // Enum types.
    for (const [name, labels] of laravel.enums) {
        const n = nest.enums.get(name);
        if (n === undefined) add('enum', name, 'MISSING');
        else if (n !== labels) add('enum', name, 'MISMATCH', undefined, `lara={${labels}} nest={${n}}`);
    }
    for (const name of nest.enums.keys()) if (!laravel.enums.has(name)) add('enum', name, 'EXTRA');

    // Views.
    for (const v of laravel.views) if (!nest.views.has(v)) add('view', v, 'MISSING');
    for (const v of nest.views) if (!laravel.views.has(v)) add('view', v, 'EXTRA');

    return findings;
}
