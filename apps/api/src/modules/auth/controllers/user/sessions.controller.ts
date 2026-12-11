// Ports of User\Account\{ListSessions,DestroySession,DestroyAllSessions}
// Controllers + Admin\Sso\IssueBuilderTicketController +
// Public\Auth\RedeemBuilderTicketController.
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import { ApiForbiddenResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { TenantGateway } from '../../../../core/gateways/interfaces/tenant.gateway';
import { getRequestContext } from '../../../../core/context/request-context';
import { RedeemTicketDto } from '../../dto/admin.dto';
import { SessionActions } from '../../actions/user/sessions.actions';
import { IssueBuilderTicketAction, RedeemBuilderTicketAction } from '../../actions/public/sso.actions';
import { bearerOf } from '../../guards/guard-support';
import { toSession } from '../../mappers/admin.mapper';
import { toSignInResponse } from '../../mappers/sign-in.mapper';
import { AuthUserRepository } from '../../repositories/user.repository';

@ApiTags('Auth (user)')
@Controller({ path: 'auth/user/account', version: '1' })
export class UserSessionsController extends BaseController {
    constructor(private readonly sessions: SessionActions) {
        super();
    }

    private actorId(): number {
        const id = getRequestContext()?.actorId;
        if (id === undefined) throw new Error('Session management requires an authenticated principal.');
        return id;
    }

    @Get('sessions')
    @RouteName('api.auth.user.account.sessions.list')
    @ApiOperation({ summary: 'List own sessions' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async list(@Req() req: Request) {
        const rows = await this.sessions.listForUser(this.actorId());
        const currentId = await this.sessions.currentTokenId(bearerOf(req));
        return this.respondCollection(rows.map((t) => toSession(t, currentId)));
    }

    @Delete('sessions')
    @HttpCode(204)
    @RouteName('api.auth.user.account.sessions.destroy-all')
    @ApiOperation({ summary: 'Sign out everywhere (revokes the current token too)' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    async destroyAll() {
        await this.sessions.destroyAllOwn(this.actorId());
    }

    @Delete('sessions/:id')
    @HttpCode(204)
    @RouteName('api.auth.user.account.sessions.destroy')
    @ApiOperation({ summary: 'Revoke another own session' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiNotFoundResponse()
    async destroy(@Param('id') id: string) {
        await this.sessions.destroyOwn(this.actorId(), id);
    }
}

@ApiTags('Auth (admin)')
@Controller({ path: 'auth/admin/sso', version: '1' })
export class AdminSsoController {
    constructor(
        private readonly issue: IssueBuilderTicketAction,
        private readonly context: TenantContextService,
    ) {}

    @Post('builder-ticket')
    @HttpCode(200)
    @RouteName('api.auth.admin.sso.builder-ticket')
    @ApiOperation({ summary: 'Mint a builder SSO ticket' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    async mint() {
        const actorId = getRequestContext()?.actorId ?? 0;
        const tenantId = this.context.tenantId() ?? 0;
        return { data: await this.issue.handle(actorId, tenantId) };
    }
}

@ApiTags('Auth (public)')
@Controller({ path: 'auth/public/auth/sso', version: '1' })
export class PublicSsoController {
    constructor(
        private readonly redeem: RedeemBuilderTicketAction,
        private readonly users: AuthUserRepository,
        private readonly registry: GatewayRegistry,
        private readonly context: TenantContextService,
    ) {}

    @Post('builder-ticket/redeem')
    @HttpCode(200)
    @RouteName('api.auth.public.auth.sso.builder-redeem')
    @ApiOperation({ summary: 'Redeem a builder SSO ticket (throttle:auth-sign-in)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async redeemTicket(@Body() dto: RedeemTicketDto) {
        const result = await this.redeem.handle(dto.ticket);
        const user = await this.users.findFullById(result.userId);
        const tenants = this.registry.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
        const memberships = await tenants.membershipsFor(result.userId);
        return toSignInResponse(
            {
                user: {
                    id: result.userId,
                    email: result.email,
                    email_verified_at: user!.email_verified_at,
                    is_active: user!.is_active,
                    comment: user!.comment,
                },
                token: result.token,
                memberships,
                active_tenant: memberships.length === 1 ? memberships[0]! : null,
                device_is_new: result.device_is_new,
            },
            this.context.tenantId(),
        );
    }
}
