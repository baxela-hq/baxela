// Phase F tables: Core reference data (platform-tier), personal_access_tokens
// (+ machine-token tenant_id), and core_idempotency_keys (§6.6).
// Table names carry the core_ DB_PREFIX (Modules/Core/app/Schemas/Module.php).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCoreKernelTables20261207000001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE core_countries (
                id BIGSERIAL PRIMARY KEY,
                code CHAR(2) NOT NULL UNIQUE,
                code3 CHAR(3) NOT NULL UNIQUE,
                name VARCHAR(255) NOT NULL,
                native_name VARCHAR(255) NULL,
                emoji VARCHAR(10) NULL,
                phone_code VARCHAR(5) NULL,
                created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
                updated_at TIMESTAMP(0) NOT NULL DEFAULT now()
            )
        `);

        await queryRunner.query(`
            CREATE TABLE core_currencies (
                id BIGSERIAL PRIMARY KEY,
                code CHAR(3) NOT NULL UNIQUE,
                name VARCHAR(255) NOT NULL,
                native_name VARCHAR(255) NULL,
                decimal_places SMALLINT NOT NULL DEFAULT 2 CHECK (decimal_places >= 0),
                symbol VARCHAR(255) NULL,
                is_default BOOLEAN NOT NULL DEFAULT FALSE,
                is_symbol_right BOOLEAN NOT NULL DEFAULT FALSE,
                exchange_rate NUMERIC(16,8) NOT NULL DEFAULT 1.00000000,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
                updated_at TIMESTAMP(0) NOT NULL DEFAULT now()
            )
        `);
        await queryRunner.query(
            `CREATE UNIQUE INDEX core_currencies_one_default_unique ON core_currencies (is_default) WHERE is_default`,
        );

        await queryRunner.query(`
            CREATE TABLE core_languages (
                id BIGSERIAL PRIMARY KEY,
                locale CHAR(5) NOT NULL UNIQUE,
                name VARCHAR(255) NOT NULL,
                native_name VARCHAR(255) NULL,
                code CHAR(2) NOT NULL,
                code3 CHAR(3) NOT NULL,
                is_rtl BOOLEAN NOT NULL DEFAULT FALSE,
                is_active BOOLEAN NOT NULL DEFAULT FALSE,
                is_default BOOLEAN NOT NULL DEFAULT FALSE,
                position SMALLINT NULL,
                date_format VARCHAR(255) NULL,
                time_format VARCHAR(255) NULL,
                created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
                updated_at TIMESTAMP(0) NOT NULL DEFAULT now()
            )
        `);

        await queryRunner.query(`
            CREATE TABLE core_regions (
                id BIGSERIAL PRIMARY KEY,
                country_code CHAR(2) NOT NULL,
                code VARCHAR(10) NOT NULL UNIQUE,
                name VARCHAR(255) NOT NULL,
                created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
                updated_at TIMESTAMP(0) NOT NULL DEFAULT now()
            )
        `);
        await queryRunner.query(`CREATE INDEX core_regions_country_code_index ON core_regions (country_code)`);

        await queryRunner.query(`
            CREATE TABLE core_extensions (
                id BIGSERIAL PRIMARY KEY,
                slug VARCHAR(255) NOT NULL UNIQUE,
                enabled BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
                updated_at TIMESTAMP(0) NOT NULL DEFAULT now()
            )
        `);
        await queryRunner.query(`CREATE INDEX core_extensions_enabled_index ON core_extensions (enabled)`);

        await queryRunner.query(`
            CREATE TABLE personal_access_tokens (
                id BIGSERIAL PRIMARY KEY,
                tokenable_type VARCHAR(255) NOT NULL,
                tokenable_id BIGINT NOT NULL,
                name TEXT NOT NULL,
                token VARCHAR(64) NOT NULL UNIQUE,
                abilities TEXT NULL,
                last_used_at TIMESTAMP(0) NULL,
                expires_at TIMESTAMP(0) NULL,
                tenant_id BIGINT NULL,
                created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
                updated_at TIMESTAMP(0) NOT NULL DEFAULT now()
            )
        `);
        await queryRunner.query(
            `CREATE INDEX personal_access_tokens_tokenable_type_tokenable_id_index ON personal_access_tokens (tokenable_type, tokenable_id)`,
        );
        await queryRunner.query(`CREATE INDEX personal_access_tokens_expires_at_index ON personal_access_tokens (expires_at)`);
        await queryRunner.query(
            `CREATE INDEX personal_access_tokens_tenant_idx ON personal_access_tokens (tenant_id) WHERE tenant_id IS NOT NULL`,
        );

        await queryRunner.query(`
            CREATE TABLE core_idempotency_keys (
                id BIGSERIAL PRIMARY KEY,
                tenant_id BIGINT NOT NULL,
                user_id BIGINT NULL,
                principal_key VARCHAR(255) NOT NULL,
                key VARCHAR(255) NOT NULL,
                status VARCHAR(32) NOT NULL CHECK (status IN ('processing', 'completed')),
                claim_token VARCHAR(64) NULL,
                response JSONB NULL,
                expires_at TIMESTAMP(0) NOT NULL,
                committed_at TIMESTAMP(0) NULL,
                created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
                UNIQUE (tenant_id, principal_key, key)
            )
        `);
        await queryRunner.query(`CREATE INDEX core_idempotency_keys_tenant_id_index ON core_idempotency_keys (tenant_id)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS core_idempotency_keys`);
        await queryRunner.query(`DROP TABLE IF EXISTS personal_access_tokens`);
        await queryRunner.query(`DROP TABLE IF EXISTS core_extensions`);
        await queryRunner.query(`DROP TABLE IF EXISTS core_regions`);
        await queryRunner.query(`DROP TABLE IF EXISTS core_languages`);
        await queryRunner.query(`DROP TABLE IF EXISTS core_currencies`);
        await queryRunner.query(`DROP TABLE IF EXISTS core_countries`);
    }
}
