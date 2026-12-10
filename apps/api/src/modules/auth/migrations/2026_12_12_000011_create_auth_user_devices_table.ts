// Port of 2026_11_12_100002_create_auth_user_devices_table.php.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthUserDevicesTable20261212000011 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_user_devices (
                id BIGSERIAL PRIMARY KEY,
                user_id BIGINT NOT NULL,
                device_name VARCHAR(100) NOT NULL,
                first_seen_at TIMESTAMP(0) NOT NULL,
                last_seen_at TIMESTAMP(0) NOT NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT auth_user_devices_id_check CHECK ((id >= 0)),
                CONSTRAINT auth_user_devices_user_id_check CHECK ((user_id >= 0)),
                CONSTRAINT auth_user_devices_user_id_device_name_unique UNIQUE (user_id, device_name),
                CONSTRAINT auth_user_devices_user_id_foreign FOREIGN KEY (user_id)
                    REFERENCES auth_users(id) ON DELETE CASCADE
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_user_devices CASCADE`);
    }
}