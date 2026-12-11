// Ports of RequestGoogleNonceAuthController + GoogleSignInAuthController.
// Both endpoints are flag-gated (auth.google.enabled) and throttled
// (auth-sign-in); success uses the SignInResource envelope, the OTP branch
// its own.
import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { TenantGateway } from '../../../../core/gateways/interfaces/tenant.gateway';
import { AUTH_CONFIG } from '../../config';
import { GoogleDisabledException } from '../../exceptions/auth.exception';
import { GoogleSignInDto } from '../../dto/google.dto';
import { GoogleSignInAction } from '../../actions/public/google.action';
import { SignInNonceService } from '../../support/google/sign-in-nonce.service';
import { AuthUserRepository } from '../../repositories/user.repository';
import { toSignInResponse } from '../../mappers/sign-in.mapper';
import { headerUuid } from './sign-in.controller';

@ApiTags('Auth (public)')
@Controller({ path: 'auth/public/auth', version: '1' })
export class GoogleController {
    constructor(
        private readonly action: GoogleSignInAction,
        private readonly nonces: SignInNonceService,
        private readonly users: AuthUserRepository,
        private readonly registry: GatewayRegistry,
        private readonly context: TenantContextService,
    ) {}

    @Post('google/nonce')
    @HttpCode(200)
    @RouteName('api.auth.public.auth.google.nonce')
    @ApiOperation({ summary: 'Issue a single-use Google nonce (flag-gated, throttle:auth-sign-in)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    async nonce() {
        if (!AUTH_CONFIG.google.enabled) throw new GoogleDisabledException();
        return { data: { nonce: await this.nonces.issue() } };
    }

    @Post('google')
    @HttpCode(200)
    @RouteName('api.auth.public.auth.google.signin')
    @ApiOperation({ summary: 'Sign in with Google (throttle:auth-sign-in)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async signIn(@Body() dto: GoogleSignInDto, @Req() req: Request) {
        const outcome = await this.action.handle(dto, {
            userAgent: req.headers['user-agent'],
            cartToken: headerUuid(req, 'x-cart-token'),
        });
        if (outcome.kind === 'requires_activation') {
            return { data: { requires_activation: true, email: outcome.email } };
        }
        const user = await this.users.findAuthById(outcome.userId);
        const tenants = this.registry.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
        const memberships = await tenants.membershipsFor(outcome.userId);
        return toSignInResponse(
            {
                user: user!,
                token: outcome.token,
                memberships,
                active_tenant: memberships.length === 1 ? memberships[0]! : null,
                device_is_new: false,
            },
            this.context.tenantId(),
        );
    }
}
