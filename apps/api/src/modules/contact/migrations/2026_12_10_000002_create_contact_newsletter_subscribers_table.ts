// Port of 2026_09_30_000100_create_newsletter_subscribers_table.php — byte
// DDL parity, including the functional case-insensitive unique index
// (postgres-migration DD2) and the tenant_id immutability trigger.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateContactNewsletterSubscribersTable20261210000002 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE contact_newsletter_subscribers (
                id BIGSERIAL PRIMARY KEY,
                tenant_id BIGINT NOT NULL,
                email VARCHAR(255) NOT NULL,
                locale VARCHAR(12) NULL,
                status VARCHAR(255) NOT NULL DEFAULT 'subscribed',
                created_at TIMESTAMP(0) NULL,
                updated_at TIMESTAMP(0) NULL,
                CONSTRAINT contact_newsletter_subscribers_id_check CHECK ((id >= 0)),
                CONSTRAINT contact_newsletter_subscribers_tenant_id_check CHECK ((tenant_id >= 0)),
                CONSTRAINT contact_newsletter_subscribers_status_check CHECK ((status = ANY (ARRAY['subscribed'::character varying, 'unsubscribed'::character varying]::character varying[])))
            )
        `);
        await queryRunner.query(
            `CREATE INDEX contact_newsletter_subscribers_tenant_id_index ON contact_newsletter_subscribers USING btree (tenant_id)`,
        );
        await queryRunner.query(
            `CREATE INDEX contact_newsletter_subscribers_status_created_at_index ON contact_newsletter_subscribers USING btree (status, created_at)`,
        );
        await queryRunner.query(
            `CREATE UNIQUE INDEX newsletter_email_lower_unique ON contact_newsletter_subscribers USING btree (tenant_id, lower(email))`,
        );
        await queryRunner.query(
            `CREATE TRIGGER contact_newsletter_subscribers_tenant_immutable
             BEFORE UPDATE ON contact_newsletter_subscribers
             FOR EACH ROW
             WHEN (OLD.tenant_id IS DISTINCT FROM NEW.tenant_id)
             EXECUTE FUNCTION baxela_forbid_tenant_id_change()`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS contact_newsletter_subscribers`);
    }
}
