// Port of Public\Auth\SignInAuthController — POST /api/v1/auth/public/auth/signin.
import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { SignInDto } from '../../dto/sign-in.dto';
import { SignInAction } from '../../actions/public/sign-in.action';
import { toSignInResponse } from '../../mappers/sign-in.mapper';

@ApiTags('Auth (public)')
@Controller({ path: 'auth/public/auth', version: '1' })
export class SignInController {
    constructor(
        private readonly action: SignInAction,
        private readonly context: TenantContextService,
    ) {}

    @Post('signin')
    @HttpCode(200)
    @RouteName('api.auth.public.auth.signin')
    @ApiOperation({ summary: 'Password sign-in (throttle:auth-sign-in)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async signIn(@Body() dto: SignInDto, @Req() req: Request) {
        const outcome = await this.action.handle(dto, {
            userAgent: req.headers['user-agent'],
            cartToken: headerUuid(req, 'x-cart-token'),
        });
        // S.1 D3/D9: challenge responses return directly — no SignInResource.
        if (outcome.kind === 'two_factor') {
            return { data: { two_factor_required: true, challenge_token: outcome.challenge_token } };
        }
        if (outcome.kind === 'two_factor_enrollment') {
            return { data: { two_factor_enrollment_required: true, challenge_token: outcome.challenge_token } };
        }
        return toSignInResponse(outcome.success, this.context.tenantId());
    }
}

export function headerUuid(req: Request, name: string): string | undefined {
    const value = req.headers[name];
    if (typeof value !== 'string') return undefined;
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuid.test(value) ? value : undefined;
}
