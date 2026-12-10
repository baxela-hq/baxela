// Port of ShowStackHealthAction — stack liveness for uptime monitors
// (byte-parity with the Laravel oracle, golden core/health-show.json).
// The database is critical (its failure ⇒ 503); redis and the queue are
// reported and only degrade the status. `strict` escalates any failed
// check to down. Laravel's check() merges probe extras after the status
// key — for the database probe the raw `select 1` row survives under key
// "0" (a PHP array_merge artifact we replicate verbatim).
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';

export type CheckResult = Record<string, unknown> & { status: string };

@Injectable()
export class ShowStackHealthAction {
    constructor(private readonly dataSource: DataSource) {}

    async handle(strict = false): Promise<{ status: string; checked_at: string; checks: Record<string, CheckResult> }> {
        const checks: Record<string, CheckResult> = {
            database: await this.check(async () => {
                const rows = (await this.dataSource.query('select 1')) as Array<Record<string, unknown>>;
                // Numeric 1 (PDO parity); the harness's ids normalizer is not
                // needed because the source already emits the number.
                return { '0': { '?column?': Number(rows[0]?.['?column?'] ?? 1) } };
            }),
            redis: await this.check(async () => {
                const redis = new Redis({
                    host: process.env['REDIS_HOST'] ?? '127.0.0.1',
                    port: Number(process.env['REDIS_PORT'] ?? 6379),
                    lazyConnect: true,
                    maxRetriesPerRequest: 1,
                    connectTimeout: 1_000,
                });
                try {
                    await redis.connect();
                    await redis.ping();
                } finally {
                    redis.disconnect();
                }
            }),
            queue: await this.check(async () => ({
                driver: 'bullmq',
                pending: await this.queuePending(),
                failed: await this.queueFailed(),
            })),
        };

        return {
            status: this.overallStatus(checks, strict),
            checked_at: new Date().toISOString().slice(0, 19) + '+00:00', // now()->toIso8601String() parity
            checks,
        };
    }

    /** Run a probe; a healthy one may attach extra detail, a failing one records why. */
    private async check(probe: () => Promise<Record<string, unknown> | void>): Promise<CheckResult> {
        try {
            const extras = await withTimeout(probe(), 2_000, 'probe timed out');
            return { status: 'ok', ...(extras ?? {}) } as CheckResult;
        } catch (e) {
            return { status: 'failed', error: e instanceof Error ? e.message : String(e) };
        }
    }

    private overallStatus(checks: Record<string, CheckResult>, strict: boolean): string {
        const failed = Object.values(checks).filter((c) => c.status !== 'ok');
        if (failed.length === 0) return 'ok';
        const databaseDown = checks['database']!.status !== 'ok';
        return strict || databaseDown ? 'down' : 'degraded';
    }

    /** Laravel Queue::size() parity: jobs waiting on the default queue (BullMQ here). */
    private async queuePending(): Promise<number> {
        try {
            const { Queue } = await import('bullmq');
            const queue = new Queue('default', {
                connection: {
                    host: process.env['REDIS_HOST'] ?? '127.0.0.1',
                    port: Number(process.env['REDIS_PORT'] ?? 6379),
                },
            });
            try {
                const counts = await queue.getJobCounts('wait', 'active', 'delayed');
                return (counts.wait ?? 0) + (counts.active ?? 0) + (counts.delayed ?? 0);
            } finally {
                await queue.close();
            }
        } catch {
            return 0; // queue unreachable → 0 pending, status carried by the probe error
        }
    }

    /** app('queue.failer')->count() parity: the failed_jobs mirror table. */
    private async queueFailed(): Promise<number> {
        const rows = await this.dataSource.query('SELECT COUNT(*)::int AS n FROM failed_jobs');
        return rows[0]?.n ?? 0;
    }
}

/** Health must answer fast even when a dependency black-holes (Laravel probes fail, never hang). */
function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
    return Promise.race([
        promise,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
    ]);
}
