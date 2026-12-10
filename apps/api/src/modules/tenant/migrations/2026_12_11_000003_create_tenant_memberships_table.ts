// Port of 2026_11_25_000003_create_tenant_memberships_table.php.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenantMembershipsTable20261211000003 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE tenant_memberships (
                id BIGSERIAL PRIMARY KEY,
                tenant_id BIGINT NOT NULL,
                user_id BIGINT NOT NULL,
                status VARCHAR(20) NOT NULL DEFAULT 'active',
                is_owner BOOLEAN NOT NULL DEFAULT false,
                joined_at TIMESTAMP(0) NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT tenant_memberships_id_check CHECK ((id >= 0)),
                CONSTRAINT tenant_memberships_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT tenant_memberships_user_id_check CHECK ((user_id >= 0)),
                CONSTRAINT tenant_memberships_tenant_user_unique UNIQUE (tenant_id, user_id),
                CONSTRAINT tenant_memberships_tenant_id_foreign FOREIGN KEY (tenant_id)
                    REFERENCES tenant_tenants(id) ON DELETE CASCADE
            )
        `);
        await queryRunner.query(`CREATE INDEX tenant_memberships_user_idx ON tenant_memberships USING btree (user_id)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS tenant_memberships CASCADE`);
    }
}