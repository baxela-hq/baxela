// Port of 2026_09_08_153239_create_permission_tables.php (model_has_roles).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthModelHasRolesTable20261212000004 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_model_has_roles (
                role_id BIGINT NOT NULL,
                model_type VARCHAR(255) NOT NULL,
                model_id BIGINT NOT NULL,
                tenant_id BIGINT NOT NULL,
                CONSTRAINT auth_model_has_roles_pkey PRIMARY KEY (tenant_id, role_id, model_id, model_type),
                CONSTRAINT auth_model_has_roles_role_id_check CHECK ((role_id >= 0)),
                CONSTRAINT auth_model_has_roles_model_id_check CHECK ((model_id >= 0)),
                CONSTRAINT auth_model_has_roles_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT auth_model_has_roles_role_id_foreign FOREIGN KEY (role_id)
                    REFERENCES auth_roles(id) ON DELETE CASCADE
            )
        `);
        await queryRunner.query(
            `CREATE INDEX model_has_roles_model_id_model_type_index ON auth_model_has_roles USING btree (model_id, model_type)`,
        );
        await queryRunner.query(`CREATE INDEX model_has_roles_team_foreign_key_index ON auth_model_has_roles USING btree (tenant_id)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_model_has_roles CASCADE`);
    }
}