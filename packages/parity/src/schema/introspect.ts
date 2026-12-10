// PostgreSQL introspection for the DDL parity gate. Both `baxela_backend`
// (Laravel) and `baxela_nest` (Nest) live on the same dev server, so the gate
// compares two catalogs directly across every object type the plan names:
// tables, columns, FKs (incl. composite tenant FKs), indexes (incl. partial
// predicates), CHECK constraints, triggers + trigger functions, sequences +
// ownership, enum types, and views/functions.

import { Client } from 'pg';
import { config } from '../config.js';

export interface ColumnSig {
    table: string;
    name: string;
    type: string;
    nullable: boolean;
    default: string;
}

export interface DbSchema {
    tables: Set<string>;
    columns: ColumnSig[];
    indexes: Map<string, { table: string; def: string }>;
    checks: Map<string, { table: string; def: string }>;
    fks: Map<string, { table: string; def: string }>;
    triggers: Map<string, { table: string; def: string }>;
    functions: Map<string, { args: string; src: string }>;
    sequences: Map<string, { ownedBy: string | null }>;
    enums: Map<string, string>;
    views: Set<string>;
}

function ident(name: string): string {
    // Our object names are lowercase snake_case; nothing needs quoting.
    return name;
}

function normalizeDefault(def: string | null): string {
    if (def === null) return '';
    const d = def.trim().replace(/\s+/g, ' ');
    if (/^(now\(\)|current_timestamp)$/i.test(d)) return 'current_timestamp';
    return d;
}

function typeSignature(row: Record<string, unknown>): string {
    const dataType = String(row['data_type'] ?? '');
    const udt = String(row['udt_name'] ?? '');
    const charLen = row['character_maximum_length'];
    const precision = row['numeric_precision'];
    const scale = row['numeric_scale'];
    const dtPrecision = row['datetime_precision'];
    switch (dataType) {
        case 'character varying':
            return charLen ? `varchar(${charLen})` : 'varchar';
        case 'character':
            return charLen ? `char(${charLen})` : 'char';
        case 'numeric':
            return precision ? `numeric(${precision},${scale ?? 0})` : 'numeric';
        case 'timestamp without time zone':
            return dtPrecision !== null && dtPrecision !== undefined ? `timestamp(${dtPrecision})` : 'timestamp';
        case 'timestamp with time zone':
            return dtPrecision !== null && dtPrecision !== undefined ? `timestamptz(${dtPrecision})` : 'timestamptz';
        case 'time without time zone':
            return 'time';
        case 'USER-DEFINED':
            return `enum:${udt}`;
        case 'ARRAY':
            return `array:${udt}`;
        default:
            return dataType;
    }
}

/** Strip the `public.` schema qualifier and collapse whitespace for stable compare. */
export function normalizeDef(def: string): string {
    return def.replace(/\bpublic\./g, '').replace(/\s+/g, ' ').trim();
}

export async function introspect(database: string): Promise<DbSchema> {
    const client = new Client({
        host: config.db.host,
        port: config.db.port,
        user: config.db.user,
        password: config.db.password,
        database,
    });
    await client.connect();
    try {
        const tables = new Set<string>();
        const tableRes = await client.query(
            `SELECT c.relname AS name FROM pg_class c
             JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'migrations'
             ORDER BY 1`,
        );
        for (const r of tableRes.rows) tables.add(r.name as string);

        const colsRes = await client.query(
            `SELECT table_name, column_name, data_type, udt_name, is_nullable, column_default,
                    character_maximum_length, numeric_precision, numeric_scale, datetime_precision
             FROM information_schema.columns WHERE table_schema = 'public' AND table_name <> 'migrations'
             ORDER BY table_name, ordinal_position`,
        );
        const columns: ColumnSig[] = colsRes.rows.map((r) => ({
            table: r.table_name as string,
            name: r.column_name as string,
            type: typeSignature(r),
            nullable: r.is_nullable === 'YES',
            default: normalizeDefault(r.column_default as string | null),
        }));

        const indexes = new Map<string, { table: string; def: string }>();
        const idxRes = await client.query(
            `SELECT indexname, tablename, indexdef FROM pg_indexes
             WHERE schemaname = 'public' AND tablename <> 'migrations' ORDER BY 1`,
        );
        for (const r of idxRes.rows) {
            indexes.set(ident(r.indexname as string), {
                table: r.tablename as string,
                def: normalizeDef(r.indexdef as string),
            });
        }

        const checks = new Map<string, { table: string; def: string }>();
        const fks = new Map<string, { table: string; def: string }>();
        const conRes = await client.query(
            `SELECT c.relname AS table_name, con.conname, con.contype, pg_get_constraintdef(con.oid) AS def
             FROM pg_constraint con
             JOIN pg_class c ON c.oid = con.conrelid
             JOIN pg_namespace n ON n.oid = con.connamespace
             WHERE n.nspname = 'public' AND con.contype IN ('c','f') AND c.relname <> 'migrations'`,
        );
        for (const r of conRes.rows) {
            const key = `${r.table_name}.${r.conname}`;
            const entry = { table: r.table_name as string, def: normalizeDef(r.def as string) };
            if (r.contype === 'c') checks.set(key, entry);
            else fks.set(key, entry);
        }

        const triggers = new Map<string, { table: string; def: string }>();
        const trgRes = await client.query(
            `SELECT t.tgname, c.relname AS table_name, pg_get_triggerdef(t.oid) AS def
             FROM pg_trigger t
             JOIN pg_class c ON c.oid = t.tgrelid
             JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND NOT t.tgisinternal AND c.relname <> 'migrations'`,
        );
        for (const r of trgRes.rows) {
            triggers.set(`${r.table_name}.${r.tgname}`, { table: r.table_name as string, def: normalizeDef(r.def as string) });
        }

        const functions = new Map<string, { args: string; src: string }>();
        const fnRes = await client.query(
            `SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args, p.prosrc
             FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
             WHERE n.nspname = 'public'`,
        );
        for (const r of fnRes.rows) {
            functions.set(`${r.proname}(${r.args})`, {
                args: r.args as string,
                src: normalizeDef((r.prosrc as string) ?? '').replace(/\s+/g, ' '),
            });
        }

        const sequences = new Map<string, { ownedBy: string | null }>();
        const seqRes = await client.query(
            `SELECT c.relname AS seq FROM pg_class c
             JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relkind = 'S' AND c.relname <> 'migrations_id_seq'`,
        );
        for (const r of seqRes.rows) sequences.set(r.seq as string, { ownedBy: null });
        for (const c of columns) {
            const m = /^nextval\('([^']+)'::regclass\)$/i.exec(c.default);
            const seqName = m?.[1]?.replace(/^public\./, '');
            if (seqName && sequences.has(seqName)) sequences.set(seqName, { ownedBy: `${c.table}.${c.name}` });
        }

        const enums = new Map<string, string>();
        const enumRes = await client.query(
            `SELECT t.typname, string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) AS labels
             FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
             JOIN pg_namespace n ON n.oid = t.typnamespace
             WHERE n.nspname = 'public' GROUP BY t.typname`,
        );
        for (const r of enumRes.rows) enums.set(r.typname as string, r.labels as string);

        const views = new Set<string>();
        const viewRes = await client.query(
            `SELECT table_name FROM information_schema.views WHERE table_schema = 'public'`,
        );
        for (const r of viewRes.rows) views.add(r.table_name as string);

        return { tables, columns, indexes, checks, fks, triggers, functions, sequences, enums, views };
    } finally {
        await client.end();
    }
}
