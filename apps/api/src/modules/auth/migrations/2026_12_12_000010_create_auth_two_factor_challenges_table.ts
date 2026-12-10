// Port of 2026_11_12_000001_create_two_factor_challenges_table.php — keyed by
// a 64-char token hash.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthTwoFactorChallengesTable20261212000010 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_two_factor_challenges (
                token_hash CHAR(64) NOT NULL,
                user_id BIGINT NOT NULL,
                type VARCHAR(255) NOT NULL,
                context TEXT NULL,
                failed_attempts BIGINT NOT NULL DEFAULT '0'::bigint,
                expires_at TIMESTAMP(0) NOT NULL,
                consumed_at TIMESTAMP(0) NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT auth_two_factor_challenges_pkey PRIMARY KEY (token_hash),
                CONSTRAINT auth_two_factor_challenges_user_id_check CHECK ((user_id >= 0)),
                CONSTRAINT auth_two_factor_challenges_failed_attempts_check CHECK ((failed_attempts >= 0)),
                CONSTRAINT auth_two_factor_challenges_user_id_foreign FOREIGN KEY (user_id)
                    REFERENCES auth_users(id) ON DELETE CASCADE
            )
        `);
        await queryRunner.query(
            `CREATE INDEX auth_two_factor_challenges_expires_at_index ON auth_two_factor_challenges USING btree (expires_at)`,
        );
        await queryRunner.query(
            `CREATE INDEX auth_two_factor_challenges_user_id_type_index ON auth_two_factor_challenges USING btree (user_id, type)`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_two_factor_challenges CASCADE`);
    }
}