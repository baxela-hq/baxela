// failed_jobs — the framework-shaped mirror BullMQ failures are written
// into (OQ-8): Core's failed-job admin APIs (§4.1) read identical data to
// Laravel's, and the daily pruner manages retention. DDL byte-parity with
// Laravel's stock failed_jobs on PostgreSQL (payload TEXT, exception TEXT
// NOT NULL, uuid unique index, id unsigned-emulation check).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFailedJobs20261207000002 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE failed_jobs (
                id BIGSERIAL PRIMARY KEY,
                uuid VARCHAR(255) NOT NULL,
                connection TEXT NOT NULL,
                queue TEXT NOT NULL,
                payload TEXT NOT NULL,
                exception TEXT NOT NULL,
                failed_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT failed_jobs_id_check CHECK ((id >= 0))
            )
        `);
        await queryRunner.query(`CREATE UNIQUE INDEX failed_jobs_uuid_unique ON failed_jobs USING btree (uuid)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS failed_jobs`);
    }
}
