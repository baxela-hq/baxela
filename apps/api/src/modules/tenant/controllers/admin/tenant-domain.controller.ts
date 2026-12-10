// Port of the 5 Admin\TenantDomain controllers.
import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
    ApiCreatedResponse,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
    ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { TenantDomainDto } from '../../dto/tenant-domain.dto';
import { toTenantDomain } from '../../mappers/tenant-domain.mapper';
import {
    AttachTenantDomainAction,
    IssueDomainChallengeAction,
    ListTenantDomainsAction,
    ReleaseTenantDomainAction,
    VerifyTenantDomainAction,
} from '../../actions/admin/tenant-domain.actions';

@ApiTags('Tenant (admin)')
@Controller('tenant/admin')
export class AdminTenantDomainController extends BaseController {
    constructor(
        private readonly listAction: ListTenantDomainsAction,
        private readonly attachAction: AttachTenantDomainAction,
        private readonly releaseAction: ReleaseTenantDomainAction,
        private readonly challengeAction: IssueDomainChallengeAction,
        private readonly verifyAction: VerifyTenantDomainAction,
    ) {
        super();
    }

    @Get('tenants/:id/domains')
    @RouteName('api.tenant.admin.tenants.domains.list')
    @ApiOperation({ summary: 'List a store domains' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async list(@Param('id') id: string) {
        return this.respondCollection((await this.listAction.handle(id)).map(toTenantDomain));
    }

    @Post('tenants/:id/domains')
    @HttpCode(201)
    @RouteName('api.tenant.admin.tenants.domains.attach')
    @ApiOperation({ summary: 'Attach a domain (pending until verified)' })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    @ApiUnprocessableEntityResponse()
    async attach(@Param('id') id: string, @Body() dto: TenantDomainDto) {
        return this.respondSingle(
            toTenantDomain(await this.attachAction.handle(id, dto as unknown as Record<string, unknown>)),
        );
    }

    @Delete('tenants/:id/domains/:domainId')
    @HttpCode(204)
    @RouteName('api.tenant.admin.tenants.domains.release')
    @ApiOperation({ summary: 'Release a domain (starts cooling-off)' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async release(@Param('id') id: string, @Param('domainId') domainId: string): Promise<void> {
        await this.releaseAction.handle(id, domainId);
    }

    @Post('tenants/:id/domains/:domainId/challenge')
    @HttpCode(200)
    @RouteName('api.tenant.admin.tenants.domains.challenge')
    @ApiOperation({ summary: 'Issue a verification challenge' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async challenge(@Param('id') id: string, @Param('domainId') domainId: string) {
        return this.respondSingle(await this.challengeAction.handle(id, domainId));
    }

    @Post('tenants/:id/domains/:domainId/verify')
    @HttpCode(200)
    @RouteName('api.tenant.admin.tenants.domains.verify')
    @ApiOperation({ summary: 'Verify a domain against its challenge' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async verify(@Param('id') id: string, @Param('domainId') domainId: string) {
        return this.respondSingle(toTenantDomain(await this.verifyAction.handle(id, domainId)));
    }
}