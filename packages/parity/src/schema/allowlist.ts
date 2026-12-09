import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { PATHS } from '../paths.js';

export type AllowStatus = 'not_ported' | 'accepted_divergence';

export interface AllowEntry {
    kind: string;
    name: string;
    status: AllowStatus;
    reason: string;
}

export interface Allowlist {
    _comment?: string;
    entries: AllowEntry[];
}

const DEFAULT: Allowlist = {
    _comment:
        'Objects the schema gate tolerates, each with a written reason. `not_ported` = the owning module/phase has not landed yet. `accepted_divergence` = a real difference G surfaced on an already-ported object and is reporting to the owner (never silent). A table-level `not_ported` entry cascades to its columns/indexes/constraints/triggers. Removing an entry makes the gate strict again.',
    entries: [],
};

export function loadAllowlist(): Allowlist {
    if (!existsSync(PATHS.schemaAllowlist)) return structuredClone(DEFAULT);
    const parsed = JSON.parse(readFileSync(PATHS.schemaAllowlist, 'utf8')) as Allowlist;
    if (!Array.isArray(parsed.entries)) throw new Error('schema-allowlist.json: entries must be an array');
    return parsed;
}

export function saveAllowlist(list: Allowlist): void {
    writeFileSync(PATHS.schemaAllowlist, JSON.stringify(list, null, 2) + '\n', 'utf8');
}

export function entryKey(kind: string, name: string): string {
    return `${kind}:${name}`;
}

export interface AllowLookup {
    /** The entry that excuses this object, if any. */
    (kind: string, name: string, table?: string): AllowEntry | undefined;
}

export function makeAllowLookup(list: Allowlist): AllowLookup {
    const map = new Map<string, AllowEntry>();
    for (const e of list.entries) map.set(entryKey(e.kind, e.name), e);
    return (kind, name, table) => {
        const direct = map.get(entryKey(kind, name));
        if (direct) return direct;
        if (kind !== 'table' && table) return map.get(entryKey('table', table));
        return undefined;
    };
}

/**
 * Functions cannot cascade from a table entry, so not-yet-ported engines'
 * functions are classified by name. Returns null when the function is not
 * recognizably owned by a future phase (a genuine divergence).
 */
export function inferFunctionReason(name: string): string | null {
    if (name.startsWith('baxela_media')) return 'Media module function (Phase M not ported)';
    if (name.startsWith('prevent_tenant_id_change')) {
        return 'Stale live-DB function: the current Laravel migration already renamed it to baxela_forbid_tenant_id_change (which Nest has); disappears on the owner\'s next migrate:fresh';
    }
    return null;
}

/** Best-effort owning-module/phase reason for a not-yet-ported object. */
export function inferReason(table: string): string {
    const rules: Array<[RegExp, string]> = [
        [/^core_/, 'Core module (Phase F partial; transfer/data endpoints land in AD)'],
        [/^(auth|audit)_/, 'Auth/Audit (Phases K/AC)'],
        [/^user_/, 'User module (Phase L)'],
        [/^setting_/, 'Setting module (Phase L)'],
        [/^tenant_/, 'Tenant module (Phase J)'],
        [/^catalog_/, 'Catalog (Phases P/Q/R)'],
        [/^cart_/, 'Cart (Phase S)'],
        [/^order_/, 'Order (Phase Y)'],
        [/^discount_/, 'Discount (Phase T)'],
        [/^tax_/, 'Tax (Phase U)'],
        [/^shipping_/, 'Shipping (Phase V)'],
        [/^inventory_/, 'Inventory (Phase W)'],
        [/^payment_/, 'Payment (Phase X)'],
        [/^notification_/, 'Notification (Phase Z)'],
        [/^webhook/, 'Outbound webhooks (Phase AA)'],
        [/^support_/, 'Support (Phase AB)'],
        [/^media_/, 'Media (Phase M)'],
        [/^content_/, 'Content (Phase N)'],
        [/^menu_/, 'Menu (Phase O)'],
        [/^contact_/, 'Contact (Phase H)'],
        [/^builder_/, 'Builder (Phase AI)'],
        [/^carousel_/, 'Carousel (unassigned — owner phase decision pending)'],
        [/^extension/, 'Extensions (Phase AH)'],
    ];
    for (const [re, reason] of rules) if (re.test(table)) return reason;
    if (table === 'failed_jobs') return 'Framework table (F mirrors it; shape drift handled separately)';
    if (table === 'personal_access_tokens') return 'Sanctum tokens (Phase F; full auth in K)';
    if (table === 'password_reset_tokens' || table === 'sessions' || table === 'cache' || table === 'cache_locks' || table === 'jobs' || table === 'job_batches') {
        return 'Framework table (Laravel-only; no Nest equivalent yet)';
    }
    return 'Laravel object; owning phase not yet ported';
}
