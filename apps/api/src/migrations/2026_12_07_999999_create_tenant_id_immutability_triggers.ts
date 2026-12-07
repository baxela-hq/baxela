// Port of 2026_11_27_000001_create_tenant_id_immutability_triggers.php
// (multi-tenancy §6.8, enforcement mechanism 3 — PostgreSQL branch).
//
// Divergence, documented: Laravel's migration THROWS when a store-owned
// table or its tenant_id column is missing (it runs after every module
// table exists under global date-sorted `migrate:fresh`). The NestJS port
// creates module tables phase by phase, so this migration creates triggers
// for the tables that exist when it runs and SKIPS the rest; Phase AO's
// schema gate asserts full coverage against TenantTableInventory at the
// end of the port (same invariant, different checkpoint).
import { MigrationInterface, QueryRunner } from 'typeorm';
import { STORE_OWNED_TABLES } from '../core/tenancy/tenant-table-inventory';

const TRIGGER_FUNCTION = `
    CREATE OR REPLACE FUNCTION baxela_forbid_tenant_id_change() RETURNS trigger AS $$
    BEGIN
        IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id THEN
            RAISE EXCEPTION 'tenant_id is immutable';
        END IF;
        RETURN NEW;
    END;
    $$ LANGUAGE plpgsql
`;

export class CreateTenantIdImmutabilityTriggers20261207999999 implements MigrationInterface {
    // Runs last in filename order so every phase's tables that already
    // exist get their trigger in the same pass; late arrivals are covered
    // by re-running this migration (idempotent) or the AO schema gate.
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(TRIGGER_FUNCTION);

        const existing = new Set(
            (
                await queryRunner.query(
                    `SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()`,
                )
            ).map((r: { table_name: string }) => r.table_name),
        );

        for (const table of STORE_OWNED_TABLES) {
            if (!existing.has(table)) continue; // created by a later phase (see header)

            const columns = await queryRunner.query(
                `SELECT column_name FROM information_schema.columns
                 WHERE table_schema = current_schema() AND table_name = $1`,
                [table],
            );
            if (!columns.some((c: { column_name: string }) => c.column_name === 'tenant_id')) continue;

            await queryRunner.query(
                `DROP TRIGGER IF EXISTS ${table}_tenant_immutable ON ${table}`,
            );
            await queryRunner.query(
                `CREATE TRIGGER ${table}_tenant_immutable
                 BEFORE UPDATE ON ${table}
                 FOR EACH ROW
                 WHEN (OLD.tenant_id IS DISTINCT FROM NEW.tenant_id)
                 EXECUTE FUNCTION baxela_forbid_tenant_id_change()`,
            );
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const existing = new Set(
            (
                await queryRunner.query(
                    `SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()`,
                )
            ).map((r: { table_name: string }) => r.table_name),
        );

        for (const table of STORE_OWNED_TABLES) {
            if (existing.has(table)) {
                await queryRunner.query(`DROP TRIGGER IF EXISTS ${table}_tenant_immutable ON ${table}`);
            }
        }
        await queryRunner.query(`DROP FUNCTION IF EXISTS baxela_forbid_tenant_id_change()`);
    }
}
