// Port of CoreServiceProvider::registerCommandSchedules (scheduler
// registrations; the commands themselves live with their engines):
//   core:queue-check-backlog  every 5 min, without overlapping
//   queue:prune-failed        daily (retention_days * 24h, default 30d)
//   currencies:sync-rates     hourly, without overlapping → FX engine
//                             (Setting phase registers the provider; the
//                             cron skeleton ships here so the registration
//                             table is complete from day one)
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';

@Injectable()
export class CoreScheduler {
    private readonly logger = new Logger(CoreScheduler.name);
    private backlogCheckRunning = false;
    private fxSyncRunning = false;

    constructor(private readonly dataSource: DataSource) {}

    /** Queue-depth monitor (fresh crossings only — see QueueBacklogDetectedEvent). */
    @Cron(CronExpression.EVERY_5_MINUTES)
    async checkQueueBacklog(): Promise<void> {
        if (this.backlogCheckRunning) return; // withoutOverlapping
        this.backlogCheckRunning = true;
        try {
            const threshold = Number(process.env['QUEUE_BACKLOG_THRESHOLD'] ?? 100);
            const rows = await this.dataSource.query<{ connection: string; queue: string; size: number }[]>(
                `SELECT connection, queue, COUNT(*)::int AS size
                 FROM failed_jobs WHERE failed_at > now() - interval '5 minutes'
                 GROUP BY connection, queue`,
            );
            for (const row of rows) {
                if (row.size >= threshold) {
                    this.logger.warn(
                        `queue backlog: ${row.connection}/${row.queue} at ${row.size} (threshold ${threshold})`,
                    );
                }
            }
        } finally {
            this.backlogCheckRunning = false;
        }
    }

    /** queue:prune-failed parity (retention_days, default 30d). */
    @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
    async pruneFailedJobs(): Promise<void> {
        const retentionHours = Math.max(1, Number(process.env['FAILED_JOBS_RETENTION_DAYS'] ?? 30)) * 24;
        await this.dataSource.query(`DELETE FROM failed_jobs WHERE failed_at < now() - make_interval(hours => $1)`, [
            String(retentionHours),
        ]);
    }

    /** currencies:sync-rates tick — FX engine ports with Setting; the gate lives there. */
    @Cron(CronExpression.EVERY_HOUR)
    async syncCurrencyRates(): Promise<void> {
        if (this.fxSyncRunning) return;
        this.fxSyncRunning = true;
        try {
            this.logger.debug('currency sync tick: FX engine not yet ported (Setting phase)');
        } finally {
            this.fxSyncRunning = false;
        }
    }
}
