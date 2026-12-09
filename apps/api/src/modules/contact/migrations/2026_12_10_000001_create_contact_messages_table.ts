// Port of 2026_09_09_000100_create_contact_messages_table.php — DDL byte-parity
// with the Laravel oracle (baxela_backend, PostgreSQL). Contact tables are
// store-owned (TenantTableInventory): the tenant_id immutability trigger is
// created here (this migration runs AFTER the kernel triggers migration, which
// only covers tables existing at its time; see loop note in the pilot log).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateContactMessagesTable20261210000001 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE contact_messages (
                id BIGSERIAL PRIMARY KEY,
                tenant_id BIGINT NOT NULL,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL,
                phone VARCHAR(255) NULL,
                subject VARCHAR(255) NOT NULL,
                content TEXT NOT NULL,
                status VARCHAR(255) NOT NULL DEFAULT 'unread',
                ip_address VARCHAR(45) NULL,
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT contact_messages_id_check CHECK ((id >= 0)),
                CONSTRAINT contact_messages_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT contact_messages_status_check CHECK ((status = ANY (ARRAY['unread'::character varying, 'read'::character varying, 'replied'::character varying, 'archived'::character varying]::character varying[])))
            )
        `);
        await queryRunner.query(
            `CREATE INDEX contact_messages_tenant_id_index ON contact_messages USING btree (tenant_id)`,
        );
        await queryRunner.query(
            `CREATE INDEX contact_messages_status_created_at_index ON contact_messages USING btree (status, created_at)`,
        );
        await queryRunner.query(
            `CREATE TRIGGER contact_messages_tenant_immutable
             BEFORE UPDATE ON contact_messages
             FOR EACH ROW
             WHEN (OLD.tenant_id IS DISTINCT FROM NEW.tenant_id)
             EXECUTE FUNCTION baxela_forbid_tenant_id_change()`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS contact_messages`);
    }
}
