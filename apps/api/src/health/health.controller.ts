// Port of ShowStackHealthController — route path/name byte-identical
// (api.core.public.health.show, Modules/Core/routes/api/public.php):
// {data: {status, checked_at, checks}}, 503 when status === down.
// The D-foundation /health route is gone: F's ResolveTenantGuard failed
// it closed (unclassified), and Laravel has exactly one health route.
import { Controller, Get, HttpException, HttpStatus, Query } from '@nestjs/common';
import { ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import { BaseController } from '../core/http/base.controller';
import { RouteName } from '../core/tenancy/route-name.decorator';
import { ShowStackHealthAction } from './show-stack-health.action';

@ApiTags('Core (public)')
@Controller('core/public/health')
export class HealthController extends BaseController {
    constructor(private readonly action: ShowStackHealthAction) {
        super();
    }

    @Get()
    @RouteName('api.core.public.health.show')
    @ApiQuery({ name: 'strict', required: false, type: String })
    @ApiOkResponse({ schema: { type: 'object' } })
    async show(@Query('strict') strict?: string) {
        const health = await this.handleStrict(strict === '1' || strict === 'true');
        if (health.status === 'down') {
            // Laravel: response()->json(['data' => …], 503) — same body, down status.
            throw new HttpException(this.respondSingle(health), HttpStatus.SERVICE_UNAVAILABLE);
        }
        return this.respondSingle(health);
    }

    private handleStrict(strict: boolean) {
        return this.action.handle(strict);
    }
}
