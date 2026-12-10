// Port of 2026_09_08_153239_create_permission_tables.php (permissions part).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthPermissionsTable20261212000002 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_permissions (
                id BIGSERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                guard_name VARCHAR(255) NOT NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT auth_permissions_id_check CHECK ((id >= 0)),
                CONSTRAINT auth_permissions_name_guard_name_unique UNIQUE (name, guard_name)
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_permissions CASCADE`);
    }
}