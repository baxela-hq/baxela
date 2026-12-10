// Port of 2026_09_08_153239_create_permission_tables.php (model_has_permissions).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthModelHasPermissionsTable20261212000005 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE auth_model_has_permissions (
                permission_id BIGINT NOT NULL,
                model_type VARCHAR(255) NOT NULL,
                model_id BIGINT NOT NULL,
                tenant_id BIGINT NOT NULL,
                CONSTRAINT auth_model_has_permissions_pkey PRIMARY KEY (tenant_id, permission_id, model_id, model_type),
                CONSTRAINT auth_model_has_permissions_permission_id_check CHECK ((permission_id >= 0)),
                CONSTRAINT auth_model_has_permissions_model_id_check CHECK ((model_id >= 0)),
                CONSTRAINT auth_model_has_permissions_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT auth_model_has_permissions_permission_id_foreign FOREIGN KEY (permission_id)
                    REFERENCES auth_permissions(id) ON DELETE CASCADE
            )
        `);
        await queryRunner.query(
            `CREATE INDEX model_has_permissions_model_id_model_type_index ON auth_model_has_permissions USING btree (model_id, model_type)`,
        );
        await queryRunner.query(
            `CREATE INDEX model_has_permissions_team_foreign_key_index ON auth_model_has_permissions USING btree (tenant_id)`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS auth_model_has_permissions CASCADE`);
    }
}