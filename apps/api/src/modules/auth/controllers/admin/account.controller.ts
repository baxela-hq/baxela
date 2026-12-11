// Ports of Admin\Account\ShowAccountController + Admin\Stats\
// ShowStatsController + Admin\Permission\ListPermissionsController +
// Admin\Role\* controllers.
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiForbiddenResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { getRequestContext } from '../../../../core/context/request-context';
import { RoleDto } from '../../dto/admin.dto';
import { AdminAccountActions, ListPermissionsAction } from '../../actions/admin/account.actions';
import { AdminRoleActions } from '../../actions/admin/role.actions';
import { toAccount, toPermission, toRole } from '../../mappers/admin.mapper';

@ApiTags('Auth (admin)')
@Controller({ path: 'auth/admin', version: '1' })
export class AdminAccountController extends BaseController {
    constructor(
        private readonly account: AdminAccountActions,
        private readonly permissions: ListPermissionsAction,
    ) {
        super();
    }

    @Get('account')
    @RouteName('api.auth.admin.account.show')
    @ApiOperation({ summary: 'The authenticated admin account' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    async show() {
        const actorId = getRequestContext()?.actorId ?? 0;
        const account = await this.account.show(actorId);
        return this.respondSingle(toAccount(account.user, account.roles, account.permissions, account.tenantId));
    }

    @Get('stats')
    @RouteName('api.auth.admin.stats.show')
    @ApiOperation({ summary: 'Customer stats' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    async stats() {
        return this.respondSingle(await this.account.stats());
    }

    @Get('permissions')
    @RouteName('api.auth.admin.permissions.list')
    @ApiOperation({ summary: 'List permissions' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    async listPermissions() {
        return this.respondCollection((await this.permissions.handle()).map(toPermission));
    }
}

@ApiTags('Auth (admin)')
@Controller({ path: 'auth/admin/roles', version: '1' })
export class AdminRoleController extends BaseController {
    constructor(private readonly roles: AdminRoleActions) {
        super();
    }

    @Get()
    @RouteName('api.auth.admin.roles.list')
    @ApiOperation({ summary: 'List roles (active tenant only)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    async list() {
        return this.respondCollection((await this.roles.list()).map(toRole));
    }

    @Post()
    @HttpCode(201)
    @RouteName('api.auth.admin.roles.create')
    @ApiOperation({ summary: 'Create a role' })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiUnprocessableEntityResponse()
    async create(@Body() dto: RoleDto) {
        return this.respondSingle(toRole(await this.roles.create(dto)));
    }

    @Patch(':id')
    @RouteName('api.auth.admin.roles.update')
    @ApiOperation({ summary: 'Update a role' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    @ApiUnprocessableEntityResponse()
    async update(@Param('id') id: string, @Body() dto: RoleDto) {
        return this.respondSingle(toRole(await this.roles.update(id, dto)));
    }

    @Delete(':id')
    @HttpCode(204)
    @RouteName('api.auth.admin.roles.delete')
    @ApiOperation({ summary: 'Delete a role (in-use guard)' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    async remove(@Param('id') id: string) {
        await this.roles.delete(id);
    }
}
