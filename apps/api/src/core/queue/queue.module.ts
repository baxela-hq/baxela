// Queue module — @nestjs/bullmq over Redis + the §6.1 lifecycle wrapper.
// QUEUE_* envs mirror Laravel's queue connection config.
import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueTenantLifecycle } from './queue-tenant-lifecycle';

@Global()
@Module({
    imports: [
        BullModule.forRoot({
            connection: {
                host: process.env['QUEUE_REDIS_HOST'] ?? process.env['REDIS_HOST'] ?? '127.0.0.1',
                port: Number(process.env['QUEUE_REDIS_PORT'] ?? process.env['REDIS_PORT'] ?? 6379),
            },
            defaultJobOptions: {
                attempts: 3,
                backoff: { type: 'exponential', delay: 5_000 },
                removeOnComplete: 1_000,
                removeOnFail: false, // failed_jobs table mirror owns retention/pruning
            },
        }),
    ],
    providers: [QueueTenantLifecycle],
    exports: [BullModule, QueueTenantLifecycle],
})
export class CoreQueueModule {}
