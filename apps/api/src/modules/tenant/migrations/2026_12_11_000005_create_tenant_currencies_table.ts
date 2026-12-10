// Port of 2026_11_25_000005_create_tenant_currencies_table.php.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenantCurrenciesTable20261211000005 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE tenant_currencies (
                id BIGSERIAL PRIMARY KEY,
                tenant_id BIGINT NOT NULL,
                currency_id BIGINT NOT NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT tenant_currencies_id_check CHECK ((id >= 0)),
                CONSTRAINT tenant_currencies_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT tenant_currencies_currency_id_check CHECK ((currency_id >= 0)),
                CONSTRAINT tenant_currencies_tenant_cur_unique UNIQUE (tenant_id, currency_id),
                CONSTRAINT tenant_currencies_tenant_id_foreign FOREIGN KEY (tenant_id)
                    REFERENCES tenant_tenants(id) ON DELETE CASCADE
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS tenant_currencies CASCADE`);
    }
}