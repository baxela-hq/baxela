// Port of the 7 Admin\Membership controllers (active store's members).
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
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
import { InviteMemberDto } from '../../dto/invite-member.dto';
import { MemberRolesDto } from '../../dto/member-roles.dto';
import {
    InviteMemberAction,
    ListMembershipsAction,
    RemoveMemberAction,
    SetMemberStatusAction,
    SyncMemberRolesAction,
    TransferOwnershipAction,
} from '../../actions/admin/membership.actions';

@ApiTags('Tenant (admin)')
@Controller('tenant/admin')
export class AdminMembershipController extends BaseController {
    constructor(
        private readonly listAction: ListMembershipsAction,
        private readonly inviteAction: InviteMemberAction,
        private readonly statusAction: SetMemberStatusAction,
        private readonly transferAction: TransferOwnershipAction,
        private readonly rolesAction: SyncMemberRolesAction,
        private readonly removeAction: RemoveMemberAction,
    ) {
        super();
    }

    @Get('memberships')
    @RouteName('api.tenant.admin.memberships.list')
    @ApiOperation({ summary: 'List the active store members' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async list() {
        return this.respondCollection(await this.listAction.handle());
    }

    @Post('memberships')
    @HttpCode(201)
    @RouteName('api.tenant.admin.memberships.invite')
    @ApiOperation({ summary: 'Invite a member into the active store' })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async invite(@Body() dto: InviteMemberDto) {
        return this.respondSingle(await this.inviteAction.handle(dto.email));
    }

    @Post('memberships/:id/activate')
    @HttpCode(200)
    @RouteName('api.tenant.admin.memberships.activate')
    @ApiOperation({ summary: 'Activate a member' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async activate(@Param('id') id: string) {
        return this.respondSingle(await this.statusAction.handle(id, 'active'));
    }

    @Post('memberships/:id/suspend')
    @HttpCode(200)
    @RouteName('api.tenant.admin.memberships.suspend')
    @ApiOperation({ summary: 'Suspend a member' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async suspend(@Param('id') id: string) {
        return this.respondSingle(await this.statusAction.handle(id, 'suspended'));
    }

    @Post('memberships/:id/transfer-ownership')
    @HttpCode(200)
    @RouteName('api.tenant.admin.memberships.transfer')
    @ApiOperation({ summary: 'Transfer store ownership' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async transfer(@Param('id') id: string) {
        return this.respondSingle(await this.transferAction.handle(id));
    }

    @Put('memberships/:id/roles')
    @HttpCode(204)
    @RouteName('api.tenant.admin.memberships.roles.sync')
    @ApiOperation({ summary: 'Replace a member roles in the active store' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    @ApiUnprocessableEntityResponse()
    async roles(@Param('id') id: string, @Body() dto: MemberRolesDto): Promise<void> {
        await this.rolesAction.handle(id, dto.role_ids);
    }

    @Delete('memberships/:id')
    @HttpCode(204)
    @RouteName('api.tenant.admin.memberships.remove')
    @ApiOperation({ summary: 'Remove a member from the active store' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async remove(@Param('id') id: string): Promise<void> {
        await this.removeAction.handle(id);
    }
}