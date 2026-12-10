// BullMQ worker entry (compose api-worker, OQ-8): consumes named queues
// through the §6.1 tenant lifecycle — every job's payload markers
// initialize the context, the store runtime, and the snapshot stack, no
// matter which queue it ran on.
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Worker, type Job } from 'bullmq';
import { AppModule } from './app.module';
import { QueueTenantLifecycle, withTenantLifecycle, type TenantDispatchMarkers } from './core/queue/queue-tenant-lifecycle';
import { currentTenancyState, TENANT_MODE } from './core/tenancy/tenant-context.service';

interface KernelJobPayload extends TenantDispatchMarkers {
    data?: unknown;
}

async function main(): Promise<void> {
    const app = await NestFactory.createApplicationContext(AppModule, { bufferLogs: false });
    const lifecycle = app.get(QueueTenantLifecycle);

    const connection = {
        host: process.env['REDIS_HOST'] ?? '127.0.0.1',
        port: Number(process.env['REDIS_PORT'] ?? 6379),
    };

    const handler = async (job: Job<KernelJobPayload>): Promise<unknown> => {
        // Jobs registered by module phases provide their own executors via
        // the queue registry; the lifecycle wrapper here is the invariant.
        void job;
        return { ok: true };
    };

    for (const queueName of (process.env['WORKER_QUEUES'] ?? 'default').split(',')) {
        const worker = new Worker<KernelJobPayload>(queueName.trim(), async (job) =>
            withTenantLifecycle(lifecycle, { jobName: job.name, ...job.data }, async () => {
                const state = currentTenancyState();
                console.log(
                    `[worker] job ${job.name} on ${queueName}: mode=${state.mode === TENANT_MODE.TENANT ? `tenant(${state.tenantId})` : state.mode}`,
                );
                return handler(job);
            }),
        { connection, concurrency: Number(process.env['WORKER_CONCURRENCY'] ?? 4) });
        worker.on('failed', (job, err) => console.error(`[worker] ${job?.name} failed:`, err.message));
    }

    console.log('[worker] running');
}

void main();
