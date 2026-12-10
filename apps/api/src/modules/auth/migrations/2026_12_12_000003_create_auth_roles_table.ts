// Port of 2026_09_08_153239_create_permission_tables.php (roles part, spatie
// teams: tenant_id team key + the platform partial-unique).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthRolesTable20261212000003 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_roles (
                id BIGSERIAL PRIMARY KEY,
                tenant_id BIGINT NULL,
                name VARCHAR(255) NOT NULL,
                guard_name VARCHAR(255) NOT NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT auth_roles_id_check CHECK ((id >= 0)),
                CONSTRAINT auth_roles_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT auth_roles_tenant_id_name_guard_name_unique UNIQUE (tenant_id, name, guard_name)
            )
        `);
        await queryRunner.query(`CREATE INDEX roles_team_foreign_key_index ON auth_roles USING btree (tenant_id)`);
        await queryRunner.query(
            `CREATE UNIQUE INDEX auth_roles_platform_unique ON auth_roles (name, guard_name) WHERE tenant_id IS NULL`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_roles CASCADE`);
    }
}