// Port of 2026_11_12_100001_create_auth_sign_in_lockouts_table.php — keyed by
// a 64-char email hash (no id column).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthSignInLockoutsTable20261212000008 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_sign_in_lockouts (
                email_hash CHAR(64) NOT NULL,
                failed_attempts BIGINT NOT NULL DEFAULT '0'::bigint,
                last_failed_at TIMESTAMP(0) NULL,
                locked_until TIMESTAMP(0) NULL,
                locked_at TIMESTAMP(0) NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT auth_sign_in_lockouts_pkey PRIMARY KEY (email_hash),
                CONSTRAINT auth_sign_in_lockouts_failed_attempts_check CHECK ((failed_attempts >= 0))
            )
        `);
        await queryRunner.query(
            `CREATE INDEX auth_sign_in_lockouts_locked_until_index ON auth_sign_in_lockouts USING btree (locked_until)`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_sign_in_lockouts CASCADE`);
    }
}