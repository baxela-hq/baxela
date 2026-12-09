// Phase F tables: Core reference data (platform-tier), personal_access_tokens
// (+ machine-token tenant_id), and core_idempotency_keys (§6.6).
// DDL is byte-parity with the Laravel oracle (baxela_backend, PostgreSQL):
//   - `$table->id()` ⇒ BIGSERIAL + `{table}_id_check` CHECK (id >= 0)
//     (Laravel's Postgres unsigned emulation) + `{table}_pkey`
//   - `$table->unique(col)` ⇒ UNIQUE INDEX named `{table}_{col}_unique`
//   - `$table->timestamps()` ⇒ TIMESTAMP(0) NULL, no DB default
//     (Eloquent sets values at the ORM layer — @CreateDateColumn does the same)
//   - `$table->enum(status, …)` ⇒ varchar(255) + named enum-membership CHECK
//     with Laravel's exact constraint definition
// Verified against the live schema 2026-12-09 (Phase G senior review).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCoreKernelTables20261207000001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE core_countries (
                id BIGSERIAL PRIMARY KEY,
                code CHAR(2) NOT NULL,
                code3 CHAR(3) NOT NULL,
                name VARCHAR(255) NOT NULL,
                native_name VARCHAR(255) NULL,
                emoji VARCHAR(10) NULL,
                phone_code VARCHAR(5) NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT core_countries_id_check CHECK ((id >= 0))
            )
        `);
        await queryRunner.query(`CREATE UNIQUE INDEX core_countries_code_unique ON core_countries USING btree (code)`);
        await queryRunner.query(`CREATE UNIQUE INDEX core_countries_code3_unique ON core_countries USING btree (code3)`);

        await queryRunner.query(`
            CREATE TABLE core_currencies (
                id BIGSERIAL PRIMARY KEY,
                code CHAR(3) NOT NULL,
                name VARCHAR(255) NOT NULL,
                native_name VARCHAR(255) NULL,
                decimal_places SMALLINT NOT NULL DEFAULT 2,
                symbol VARCHAR(255) NULL,
                is_default BOOLEAN NOT NULL DEFAULT FALSE,
                is_symbol_right BOOLEAN NOT NULL DEFAULT FALSE,
                exchange_rate NUMERIC(16,8) NOT NULL DEFAULT 1.00000000,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT core_currencies_id_check CHECK ((id >= 0)),
                CONSTRAINT core_currencies_decimal_places_check CHECK ((decimal_places >= 0))
            )
        `);
        await queryRunner.query(`CREATE UNIQUE INDEX core_currencies_code_unique ON core_currencies USING btree (code)`);
        await queryRunner.query(
            `CREATE UNIQUE INDEX core_currencies_one_default_unique ON core_currencies (is_default) WHERE is_default`,
        );

        await queryRunner.query(`
            CREATE TABLE core_languages (
                id BIGSERIAL PRIMARY KEY,
                locale CHAR(5) NOT NULL,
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
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT core_languages_id_check CHECK ((id >= 0)),
                CONSTRAINT core_languages_position_check CHECK (("position" >= 0))
            )
        `);
        await queryRunner.query(`CREATE UNIQUE INDEX core_languages_locale_unique ON core_languages USING btree (locale)`);

        await queryRunner.query(`
            CREATE TABLE core_regions (
                id BIGSERIAL PRIMARY KEY,
                country_code CHAR(2) NOT NULL,
                code VARCHAR(10) NOT NULL,
                name VARCHAR(255) NOT NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT core_regions_id_check CHECK ((id >= 0))
            )
        `);
        await queryRunner.query(`CREATE UNIQUE INDEX core_regions_code_unique ON core_regions USING btree (code)`);
        await queryRunner.query(`CREATE INDEX core_regions_country_code_index ON core_regions USING btree (country_code)`);

        await queryRunner.query(`
            CREATE TABLE core_extensions (
                id BIGSERIAL PRIMARY KEY,
                slug VARCHAR(255) NOT NULL,
                enabled BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT core_extensions_id_check CHECK ((id >= 0))
            )
        `);
        await queryRunner.query(`CREATE UNIQUE INDEX core_extensions_slug_unique ON core_extensions USING btree (slug)`);
        await queryRunner.query(`CREATE INDEX core_extensions_enabled_index ON core_extensions USING btree (enabled)`);

        await queryRunner.query(`
            CREATE TABLE personal_access_tokens (
                id BIGSERIAL PRIMARY KEY,
                tokenable_type VARCHAR(255) NOT NULL,
                tokenable_id BIGINT NOT NULL,
                name TEXT NOT NULL,
                token VARCHAR(64) NOT NULL,
                abilities TEXT NULL,
                last_used_at TIMESTAMP(0) NULL,
                expires_at TIMESTAMP(0) NULL,
                tenant_id BIGINT NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT personal_access_tokens_id_check CHECK ((id >= 0)),
                CONSTRAINT personal_access_tokens_tokenable_id_check CHECK ((tokenable_id >= 0)),
                CONSTRAINT personal_access_tokens_tenant_id_check CHECK ((tenant_id >= 0))
            )
        `);
        await queryRunner.query(
            `CREATE INDEX personal_access_tokens_tokenable_type_tokenable_id_index ON personal_access_tokens USING btree (tokenable_type, tokenable_id)`,
        );
        await queryRunner.query(`CREATE INDEX personal_access_tokens_expires_at_index ON personal_access_tokens USING btree (expires_at)`);
        await queryRunner.query(
            `CREATE UNIQUE INDEX personal_access_tokens_token_unique ON personal_access_tokens USING btree (token)`,
        );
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
                status VARCHAR(255) NOT NULL DEFAULT 'processing',
                claim_token VARCHAR(255) NULL,
                response JSON NULL,
                expires_at TIMESTAMP(0) NULL,
                committed_at TIMESTAMP(0) NULL,
                created_at TIMESTAMP(0) NOT NULL,
                CONSTRAINT core_idempotency_keys_id_check CHECK ((id >= 0)),
                CONSTRAINT core_idempotency_keys_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT core_idempotency_keys_user_id_check CHECK ((user_id >= 0)),
                CONSTRAINT core_idempotency_keys_status_check CHECK (((status)::text = ANY ((ARRAY['processing'::character varying, 'completed'::character varying])::text[])))
            )
        `);
        await queryRunner.query(
            `CREATE UNIQUE INDEX core_idempotency_keys_tenant_principal_key_unique ON core_idempotency_keys USING btree (tenant_id, principal_key, key)`,
        );
        await queryRunner.query(
            `CREATE INDEX core_idempotency_keys_tenant_id_index ON core_idempotency_keys USING btree (tenant_id)`,
        );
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
