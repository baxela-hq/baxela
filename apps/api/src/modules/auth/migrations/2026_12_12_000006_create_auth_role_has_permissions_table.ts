// Port of 2026_09_08_153239_create_permission_tables.php (role_has_permissions).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthRoleHasPermissionsTable20261212000006 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_role_has_permissions (
                permission_id BIGINT NOT NULL,
                role_id BIGINT NOT NULL,
                CONSTRAINT auth_role_has_permissions_pkey PRIMARY KEY (permission_id, role_id),
                CONSTRAINT auth_role_has_permissions_permission_id_check CHECK ((permission_id >= 0)),
                CONSTRAINT auth_role_has_permissions_role_id_check CHECK ((role_id >= 0)),
                CONSTRAINT auth_role_has_permissions_permission_id_foreign FOREIGN KEY (permission_id)
                    REFERENCES auth_permissions(id) ON DELETE CASCADE,
                CONSTRAINT auth_role_has_permissions_role_id_foreign FOREIGN KEY (role_id)
                    REFERENCES auth_roles(id) ON DELETE CASCADE
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_role_has_permissions CASCADE`);
    }
}