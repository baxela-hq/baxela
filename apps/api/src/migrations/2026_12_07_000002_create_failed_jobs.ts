// failed_jobs — the framework-shaped mirror BullMQ failures are written
// into (OQ-8): Core's failed-job admin APIs (§4.1) read identical data to
// Laravel's, and the daily pruner manages retention.
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFailedJobs20261207000002 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE failed_jobs (
                id BIGSERIAL PRIMARY KEY,
                uuid VARCHAR(255) NOT NULL UNIQUE,
                connection TEXT NOT NULL,
                queue TEXT NOT NULL,
                payload JSONB NOT NULL,
                exception TEXT NULL,
                failed_at TIMESTAMP(0) NOT NULL DEFAULT now()
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS failed_jobs`);
    }
}
