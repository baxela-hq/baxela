// Ports of the Public\Auth\2FA controllers — /api/v1/auth/public/auth/2fa
// (challenge-token gated, throttle:auth-sign-in). Secret/QR + recovery codes
// are one-time material (Cache-Control: no-store).
import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { ChallengeTokenDto, VerifyTwoFactorDto } from '../../dto/two-factor.dto';
import { VerifyTwoFactorAction } from '../../actions/public/verify-two-factor.action';
import { CompleteTwoFactorEnrollmentAction } from '../../actions/public/enrollment.action';
import { toSignInResponse, toUserResource } from '../../mappers/sign-in.mapper';

@ApiTags('Auth (public)')
@Controller({ path: 'auth/public/auth/2fa', version: '1' })
export class PublicTwoFactorController {
    constructor(
        private readonly verify: VerifyTwoFactorAction,
        private readonly enrollment: CompleteTwoFactorEnrollmentAction,
        private readonly context: TenantContextService,
    ) {}

    @Post('verify')
    @HttpCode(200)
    @RouteName('api.auth.public.auth.2fa.verify')
    @ApiOperation({ summary: 'Complete a 2FA sign-in challenge (throttle:auth-sign-in)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async verifyCode(@Body() dto: VerifyTwoFactorDto) {
        const result = await this.verify.handle(dto.challenge_token, dto.code);
        return toSignInResponse(result, this.context.tenantId());
    }

    @Post('enrollment/secret')
    @HttpCode(200)
    @Header('Cache-Control', 'no-store')
    @RouteName('api.auth.public.auth.2fa.enrollment.secret')
    @ApiOperation({ summary: 'Forced-enrollment step 1: secret + QR (no-store)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async enrollmentSecret(@Body() dto: ChallengeTokenDto) {
        return { data: await this.enrollment.secret(dto.challenge_token) };
    }

    @Post('enrollment/confirm')
    @HttpCode(200)
    @Header('Cache-Control', 'no-store')
    @RouteName('api.auth.public.auth.2fa.enrollment.confirm')
    @ApiOperation({ summary: 'Forced-enrollment step 2: confirm + recovery codes (no-store)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async enrollmentConfirm(@Body() dto: VerifyTwoFactorDto) {
        const result = await this.enrollment.confirm(dto.challenge_token, dto.code);
        return {
            data: {
                token: result.token,
                user: toUserResource(result.user, this.context.tenantId()),
                settings: { currency: null, language: null },
                recovery_codes: result.recovery_codes,
            },
        };
    }
}
