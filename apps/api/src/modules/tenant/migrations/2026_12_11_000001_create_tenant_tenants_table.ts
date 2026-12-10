// Port of 2026_11_25_000001_create_tenant_tenants_table.php — DDL byte-parity
// with the Laravel oracle (baxela_backend, PostgreSQL). Installation-level
// (no tenant_id trigger).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenantTenantsTable20261211000001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE tenant_tenants (
                id BIGSERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                slug VARCHAR(255) NOT NULL,
                email VARCHAR(255) NULL,
                status VARCHAR(20) NOT NULL DEFAULT 'active',
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                deleted_at TIMESTAMP(0) NULL,
                CONSTRAINT tenant_tenants_id_check CHECK ((id >= 0)),
                CONSTRAINT tenant_tenants_slug_unique UNIQUE (slug)
            )
        `);
        await queryRunner.query(`CREATE INDEX tenant_tenants_email_idx ON tenant_tenants USING btree (email)`);
        await queryRunner.query(`CREATE INDEX tenant_tenants_status_index ON tenant_tenants USING btree (status)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS tenant_tenants CASCADE`);
    }
}