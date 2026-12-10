// Port of 0001_01_01_000000_create_users_table.php — DDL byte-parity with the
// Laravel oracle (baxela_backend, PostgreSQL). The functional lowercase-email
// unique index is a raw statement (users_email_lower_unique).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthUsersTable20261212000001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_users (
                id BIGSERIAL PRIMARY KEY,
                email VARCHAR(255) NOT NULL,
                email_verified_at TIMESTAMP(0) NULL,
                password VARCHAR(255) NOT NULL,
                is_active BOOLEAN NOT NULL DEFAULT false,
                comment VARCHAR(255) NULL,
                two_factor_secret TEXT NULL,
                two_factor_recovery_codes TEXT NULL,
                two_factor_confirmed_at TIMESTAMP(0) NULL,
                two_factor_last_used_step BIGINT NULL,
                remember_token VARCHAR(100) NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT auth_users_id_check CHECK ((id >= 0))
            )
        `);
        await queryRunner.query(`CREATE INDEX auth_users_is_active_index ON auth_users USING btree (is_active)`);
        await queryRunner.query(`CREATE UNIQUE INDEX users_email_lower_unique ON auth_users USING btree (lower(email))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_users CASCADE`);
    }
}