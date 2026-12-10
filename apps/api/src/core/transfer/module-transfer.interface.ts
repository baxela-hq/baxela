// Port of Modules\Core\Contracts\Gateways\Transfer\* — the data-transfer
// standard contract. Phase H seeds the interface + DTOs for the Contact
// participant (loop step 11b); the Transfer engine, file plane and admin
// data endpoints are owned by Phase AD (Core transfer participant + Core
// data export/import endpoints). Shapes mirror the PHP DTOs.

export const TRANSFER_KEY = {
    SOURCE_ID: 'source_id',
    PAYLOAD: 'payload',
} as const;

export const TRANSFER_STRATEGY = {
    UPDATE: 'update',
    SKIP: 'skip',
} as const;

export type TransferStrategy = (typeof TRANSFER_STRATEGY)[keyof typeof TRANSFER_STRATEGY];

export interface TransferSection {
    key: string;
    exportable: boolean;
    importable: boolean;
}

export function fullSection(key: string): TransferSection {
    return { key, exportable: true, importable: true };
}

export function exportOnlySection(key: string): TransferSection {
    return { key, exportable: true, importable: false };
}

export function importOnlySection(key: string): TransferSection {
    return { key, exportable: false, importable: true };
}

export interface ImportOptions {
    strategy: TransferStrategy;
    dryRun: boolean;
    sourceInstallation?: string;
    identified?: boolean;
    allowRawIds?: boolean;
    provenanceVerified?: boolean;
}

/** Per-section import outcome (importers count as they replay). */
export class ImportResult {
    created = 0;
    updated = 0;
    skipped = 0;
    failed = 0;
    errors: string[] = [];
    warnings: string[] = [];

    static empty(): ImportResult {
        return new ImportResult();
    }

    recordCreated(): void {
        this.created++;
    }

    recordUpdated(): void {
        this.updated++;
    }

    recordSkipped(): void {
        this.skipped++;
    }

    recordFailed(error: string): void {
        this.failed++;
        this.errors.push(error);
    }

    warn(warning: string): void {
        this.warnings.push(warning);
    }

    counts(): { created: number; updated: number; skipped: number; failed: number } {
        return { created: this.created, updated: this.updated, skipped: this.skipped, failed: this.failed };
    }

    touchedCount(): number {
        return this.created + this.updated + this.skipped;
    }
}

export interface TransferRow {
    source_id: number;
    payload: Record<string, unknown>;
}

/**
 * Every module that supports import/export of its own data implements this
 * and declares the implementation in its module config. The Transfer engine
 * (Phase AD) drives it; `importRows` replays through the module's own actions
 * and records per-row failures instead of throwing.
 */
export interface ModuleTransferInterface {
    /** Sections in dependency order (parents before children). */
    sections(): TransferSection[];

    /** Export ordered rows of one exportable section. */
    exportRows(section: string): Promise<TransferRow[]>;

    /** Replay rows of one importable section; per-row failures are recorded. */
    importRows(section: string, rows: TransferRow[], options: ImportOptions): Promise<ImportResult>;
}
