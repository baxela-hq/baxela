// Port of 2026_11_25_000004_create_tenant_languages_table.php.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenantLanguagesTable20261211000004 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE tenant_languages (
                id BIGSERIAL PRIMARY KEY,
                tenant_id BIGINT NOT NULL,
                language_id BIGINT NOT NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT tenant_languages_id_check CHECK ((id >= 0)),
                CONSTRAINT tenant_languages_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT tenant_languages_language_id_check CHECK ((language_id >= 0)),
                CONSTRAINT tenant_languages_tenant_lang_unique UNIQUE (tenant_id, language_id),
                CONSTRAINT tenant_languages_tenant_id_foreign FOREIGN KEY (tenant_id)
                    REFERENCES tenant_tenants(id) ON DELETE CASCADE
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS tenant_languages CASCADE`);
    }
}