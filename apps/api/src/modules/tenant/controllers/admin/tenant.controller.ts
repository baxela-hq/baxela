// Port of the 7 Admin\Tenant controllers — thin routes over the actions.
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
    ApiCreatedResponse,
    ApiNoContentResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
    ApiUnprocessableEntityResponse,
    ApiNotFoundResponse,
} from '@nestjs/swagger';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { TenantDto } from '../../dto/tenant.dto';
import { toTenant, toTenantWithDomains } from '../../mappers/tenant.mapper';
import {
    CreateTenantAction,
    DeleteTenantAction,
    ListTenantsAction,
    SetTenantStatusAction,
    ShowTenantAction,
    UpdateTenantAction,
} from '../../actions/admin/tenant.actions';
import { TENANT_STATUS } from '../../module';
import { ValidationException } from '../../../../core/errors/validation.exception';

@ApiTags('Tenant (admin)')
@Controller('tenant/admin')
export class AdminTenantController extends BaseController {
    constructor(
        private readonly listAction: ListTenantsAction,
        private readonly createAction: CreateTenantAction,
        private readonly showAction: ShowTenantAction,
        private readonly updateAction: UpdateTenantAction,
        private readonly statusAction: SetTenantStatusAction,
        private readonly deleteAction: DeleteTenantAction,
    ) {
        super();
    }

    @Get('tenants')
    @RouteName('api.tenant.admin.tenants.list')
    @ApiOperation({ summary: 'List all stores (platform super-admin)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async list() {
        const rows = await this.listAction.handle();
        return this.respondCollection(rows.map(({ tenant, domains }) => toTenantWithDomains(tenant, domains)));
    }

    @Post('tenants')
    @HttpCode(201)
    @RouteName('api.tenant.admin.tenants.create')
    @ApiOperation({ summary: 'Create a store' })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async create(@Body() dto: TenantDto) {
        if (!dto.slug) {
            // Laravel requires the slug on create only (shared request).
            throw new ValidationException({ slug: ['The slug field is required.'] });
        }
        return this.respondSingle(toTenant(await this.createAction.handle(dto as unknown as Record<string, unknown>)));
    }

    @Get('tenants/:id')
    @RouteName('api.tenant.admin.tenants.show')
    @ApiOperation({ summary: 'Show a store' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async show(@Param('id') id: string) {
        const { tenant, domains } = await this.showAction.handle(id);
        return this.respondSingle(toTenantWithDomains(tenant, domains));
    }

    @Patch('tenants/:id')
    @RouteName('api.tenant.admin.tenants.update')
    @ApiOperation({ summary: 'Update a store (slug is immutable)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    @ApiUnprocessableEntityResponse()
    async update(@Param('id') id: string, @Body() dto: TenantDto) {
        return this.respondSingle(toTenant(await this.updateAction.handle(id, dto as unknown as Record<string, unknown>)));
    }

    @Post('tenants/:id/suspend')
    @HttpCode(200)
    @RouteName('api.tenant.admin.tenants.suspend')
    @ApiOperation({ summary: 'Suspend a store' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async suspend(@Param('id') id: string) {
        return this.respondSingle(toTenant(await this.statusAction.handle(id, TENANT_STATUS.SUSPENDED)));
    }

    @Post('tenants/:id/activate')
    @HttpCode(200)
    @RouteName('api.tenant.admin.tenants.activate')
    @ApiOperation({ summary: 'Activate a store' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async activate(@Param('id') id: string) {
        return this.respondSingle(toTenant(await this.statusAction.handle(id, TENANT_STATUS.ACTIVE)));
    }

    @Delete('tenants/:id')
    @HttpCode(204)
    @RouteName('api.tenant.admin.tenants.delete')
    @ApiOperation({ summary: 'Soft-delete a store' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async remove(@Param('id') id: string): Promise<void> {
        await this.deleteAction.handle(id);
    }
}