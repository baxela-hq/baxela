// Port of 2026_11_14_000001_create_auth_social_accounts_table.php.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthSocialAccountsTable20261212000009 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_social_accounts (
                id BIGSERIAL PRIMARY KEY,
                user_id BIGINT NOT NULL,
                provider VARCHAR(32) NOT NULL,
                provider_user_id VARCHAR(191) NOT NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT auth_social_accounts_id_check CHECK ((id >= 0)),
                CONSTRAINT auth_social_accounts_user_id_check CHECK ((user_id >= 0)),
                CONSTRAINT auth_social_accounts_provider_provider_user_id_unique UNIQUE (provider, provider_user_id),
                CONSTRAINT auth_social_accounts_user_id_provider_unique UNIQUE (user_id, provider),
                CONSTRAINT auth_social_accounts_user_id_foreign FOREIGN KEY (user_id)
                    REFERENCES auth_users(id) ON DELETE CASCADE
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_social_accounts CASCADE`);
    }
}