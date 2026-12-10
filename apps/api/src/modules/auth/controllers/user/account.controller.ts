// Port of User\Account\{MeController, SignOutController} —
// /api/v1/auth/user/account/{me,sign-out} (auth:sanctum only, no permission).
import { Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { bearerOf } from '../../guards/guard-support';
import { MeAction, SignOutAction } from '../../actions/user/account.actions';
import { toUserResource } from '../../mappers/sign-in.mapper';

@ApiTags('Auth (user)')
@Controller({ path: 'auth/user/account', version: '1' })
export class UserAccountController extends BaseController {
    constructor(
        private readonly me: MeAction,
        private readonly signOut: SignOutAction,
        private readonly context: TenantContextService,
    ) {
        super();
    }

    @Get('me')
    @RouteName('api.auth.user.account.me')
    @ApiOperation({ summary: 'The authenticated user' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async show() {
        const user = await this.me.handle();
        // The token guard guarantees a principal; a null here is a bug.
        return this.respondSingle(toUserResource(user!, this.context.tenantId()));
    }

    @Post('sign-out')
    @HttpCode(204)
    @RouteName('api.auth.user.account.sign-out')
    @ApiOperation({ summary: 'Sign out (revoke the current token)' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    async destroy(@Req() req: Request) {
        await this.signOut.handle(bearerOf(req));
    }
}
