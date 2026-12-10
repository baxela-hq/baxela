// Port of User\Onboarding\ProvisionTenantController — the tenant-neutral
// `onboarding` audience at POST /api/v1/onboarding/tenants (outside the
// module prefix). The context stays INACTIVE; only an authenticated global
// user may provision (§3.1, §6.5 Category 3). Without K's auth the request
// context has no actor, so this returns 401 (matching Laravel's auth guard).
import { Body, Controller, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { ApiCreatedResponse, ApiForbiddenResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { getRequestContext } from '../../../../core/context/request-context';
import { ProvisionTenantDto } from '../../dto/provision-tenant.dto';
import { toTenant } from '../../mappers/tenant.mapper';
import { ProvisionTenantAction } from '../../actions/onboarding/provision-tenant.action';

@ApiTags('Tenant (onboarding)')
@Controller('onboarding')
export class OnboardingController extends BaseController {
    constructor(private readonly provisionAction: ProvisionTenantAction) {
        super();
    }

    @Post('tenants')
    @HttpCode(201)
    @RouteName('api.tenant.onboarding.tenants.store')
    @ApiOperation({ summary: 'Self-service store provisioning (tenant-neutral)' })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiUnprocessableEntityResponse()
    async provision(@Body() dto: ProvisionTenantDto) {
        const actorId = getRequestContext()?.actorId ?? null;
        if (actorId === null) throw new UnauthorizedException();
        return this.respondSingle(toTenant(await this.provisionAction.handle(actorId, dto)));
    }
}