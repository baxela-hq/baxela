// Port of 2026_03_14_204005_create_otp_codes_table.php.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthOtpCodesTable20261212000007 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_otp_codes (
                id BIGSERIAL PRIMARY KEY,
                mobile VARCHAR(11) NULL,
                email VARCHAR(255) NULL,
                type VARCHAR(255) NOT NULL,
                action VARCHAR(255) NOT NULL,
                code VARCHAR(255) NOT NULL,
                expires_at TIMESTAMP(0) NOT NULL,
                is_used BOOLEAN NOT NULL DEFAULT false,
                attempts INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT auth_otp_codes_id_check CHECK ((id >= 0)),
                CONSTRAINT auth_otp_codes_attempts_check CHECK ((attempts >= 0)),
                CONSTRAINT auth_otp_codes_type_check CHECK ((type = ANY (ARRAY['email'::character varying, 'mobile'::character varying]::character varying[]))),
                CONSTRAINT auth_otp_codes_action_check CHECK ((action = ANY (ARRAY['verify_email'::character varying, 'forgot_password'::character varying]::character varying[])))
            )
        `);
        await queryRunner.query(`CREATE INDEX auth_otp_codes_email_index ON auth_otp_codes USING btree (email)`);
        await queryRunner.query(`CREATE INDEX auth_otp_codes_mobile_index ON auth_otp_codes USING btree (mobile)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_otp_codes CASCADE`);
    }
}