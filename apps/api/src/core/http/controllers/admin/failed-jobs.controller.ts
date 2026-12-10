// Failed-job admin APIs (ownership table §4.1) — list/detail/retry/delete
// over the failed_jobs mirror (OQ-8). Addressed by uuid, like Laravel's.
// Auth/permission guards land with K; routes carry their names now.
//
// Currency-sync endpoint: the FX engine registers with the FX_PROVIDER
// token in the Setting phase; until then the gateway resolves fail-closed
// (503 core.gateway.unimplemented) — never a fake sync.
import { Controller, Delete, Get, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiConflictResponse, ApiNoContentResponse, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Queue } from 'bullmq';
import { BaseController } from '../../base.controller';
import { RouteName } from '../../../tenancy/route-name.decorator';
import { GatewayRegistry } from '../../../gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../gateways/tokens';

export interface FailedJobRow {
    id: string;
    uuid: string;
    connection: string;
    queue: string;
    payload: Record<string, unknown>;
    exception: string | null;
    failed_at: Date;
}

/** The FX engine's sync surface (registered by the Setting phase). */
export interface FxSyncProvider {
    sync(): Promise<string>;
}

@ApiTags('Core (admin)')
@Controller('core/admin/failed-jobs')
export class FailedJobsAdminController extends BaseController {
    constructor(private readonly dataSource: DataSource) {
        super();
    }

    @Get()
    @RouteName('api.core.admin.failed-jobs.list')
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async list() {
        const rows = await this.dataSource.query<FailedJobRow[]>(
            `SELECT id, uuid, connection, queue, payload, exception, failed_at FROM failed_jobs ORDER BY failed_at DESC`,
        );
        return this.respondCollection(
            rows.map((r) => ({
                uuid: r.uuid,
                connection: r.connection,
                queue: r.queue,
                exception: r.exception,
                failed_at: r.failed_at,
            })),
        );
    }

    @Get(':uuid')
    @RouteName('api.core.admin.failed-jobs.show')
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async show(@Param('uuid') uuid: string) {
        const rows = await this.dataSource.query<FailedJobRow[]>(
            `SELECT id, uuid, connection, queue, payload, exception, failed_at FROM failed_jobs WHERE uuid = $1`,
            [uuid],
        );
        const row = rows[0];
        if (!row) throw new NotFoundException();
        return this.respondSingle({
            uuid: row.uuid,
            connection: row.connection,
            queue: row.queue,
            payload: row.payload,
            exception: row.exception,
            failed_at: row.failed_at,
        });
    }

    @Post(':uuid/retry')
    @HttpCode(204)
    @RouteName('api.core.admin.failed-jobs.retry')
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    async retry(@Param('uuid') uuid: string): Promise<void> {
        const rows = await this.dataSource.query<FailedJobRow[]>(`SELECT * FROM failed_jobs WHERE uuid = $1`, [uuid]);
        const row = rows[0];
        if (!row) throw new NotFoundException();

        // Re-enqueue the stored payload onto its queue, then forget the row.
        const queue = new Queue(row.queue, {
            connection: {
                host: process.env['QUEUE_REDIS_HOST'] ?? process.env['REDIS_HOST'] ?? '127.0.0.1',
                port: Number(process.env['QUEUE_REDIS_PORT'] ?? process.env['REDIS_PORT'] ?? 6379),
            },
        });
        const payload = row.payload as { data?: unknown; name?: string; opts?: Record<string, unknown> };
        await queue.add(payload.name ?? 'unknown', payload.data ?? payload, payload.opts ?? {});
        await queue.close();
        await this.dataSource.query(`DELETE FROM failed_jobs WHERE uuid = $1`, [uuid]);
    }

    @Delete(':uuid')
    @HttpCode(204)
    @RouteName('api.core.admin.failed-jobs.delete')
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    async forget(@Param('uuid') uuid: string): Promise<void> {
        const [deleted] = await this.dataSource.query(`DELETE FROM failed_jobs WHERE uuid = $1 RETURNING uuid`, [uuid]);
        if (deleted.length === 0) throw new NotFoundException();
    }
}

@ApiTags('Core (admin)')
@Controller('core/admin/currencies')
export class CurrencySyncController extends BaseController {
    constructor(private readonly gateways: GatewayRegistry) {
        super();
    }

    @Post('sync-rates')
    @RouteName('api.core.admin.currencies.sync')
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiConflictResponse({ schema: { type: 'object' } })
    async sync() {
        const provider = this.gateways.resolve<FxSyncProvider>(GATEWAY_TOKENS.FX_PROVIDER, 'FxProvider');
        const outcome = await provider.sync();
        return this.respondSingle({ outcome });
    }
}
