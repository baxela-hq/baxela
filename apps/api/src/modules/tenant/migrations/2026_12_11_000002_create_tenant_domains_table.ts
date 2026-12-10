// Port of 2026_11_25_000002_create_tenant_domains_table.php — includes the two
// partial-unique indexes (§9.7): one live domain per host + one primary/store.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenantDomainsTable20261211000002 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE tenant_domains (
                id BIGSERIAL PRIMARY KEY,
                tenant_id BIGINT NOT NULL,
                domain VARCHAR(255) NOT NULL,
                status VARCHAR(20) NOT NULL DEFAULT 'pending',
                is_primary BOOLEAN NOT NULL DEFAULT false,
                verified_at TIMESTAMP(0) NULL,
                verification_token_hash VARCHAR(64) NULL,
                verification_method VARCHAR(10) NULL,
                verification_expires_at TIMESTAMP(0) NULL,
                released_at TIMESTAMP(0) NULL,
                cooling_off_until TIMESTAMP(0) NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT tenant_domains_id_check CHECK ((id >= 0)),
                CONSTRAINT tenant_domains_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT tenant_domains_tenant_id_foreign FOREIGN KEY (tenant_id)
                    REFERENCES tenant_tenants(id) ON DELETE CASCADE
            )
        `);
        await queryRunner.query(`CREATE INDEX tenant_domains_tenant_id_index ON tenant_domains USING btree (tenant_id)`);
        await queryRunner.query(
            `CREATE UNIQUE INDEX tenant_domains_domain_unique ON tenant_domains (domain) WHERE status <> 'released'`,
        );
        await queryRunner.query(
            `CREATE UNIQUE INDEX tenant_domains_one_primary_unique ON tenant_domains (tenant_id) WHERE is_primary`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS tenant_domains CASCADE`);
    }
}