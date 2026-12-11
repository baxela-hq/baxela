// Ports of the User\TwoFactor\* controllers — /api/v1/auth/user/2fa
// (auth:sanctum, no permission middleware; D7 self-service).
import { Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { getRequestContext } from '../../../../core/context/request-context';
import { TwoFactorCodeDto } from '../../dto/two-factor.dto';
import { ManageTwoFactorAction } from '../../actions/user/two-factor.actions';

@ApiTags('Auth (user)')
@Controller({ path: 'auth/user/2fa', version: '1' })
export class UserTwoFactorController {
    constructor(private readonly action: ManageTwoFactorAction) {}

    private actorId(): number {
        const id = getRequestContext()?.actorId;
        if (id === undefined) throw new Error('2FA self-service requires an authenticated principal.');
        return id;
    }

    @Get('status')
    @RouteName('api.auth.user.two-factor.status')
    @ApiOperation({ summary: 'Two-factor status' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async status() {
        return { data: await this.action.status(this.actorId()) };
    }

    @Post('enable')
    @HttpCode(200)
    @Header('Cache-Control', 'no-store')
    @RouteName('api.auth.user.two-factor.enable')
    @ApiOperation({ summary: 'Two-factor step 1: secret + QR (no-store)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async enable() {
        return { data: await this.action.enable(this.actorId()) };
    }

    @Post('confirm')
    @HttpCode(200)
    @Header('Cache-Control', 'no-store')
    @RouteName('api.auth.user.two-factor.confirm')
    @ApiOperation({ summary: 'Two-factor step 2: confirm + recovery codes (no-store)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async confirm(@Body() dto: TwoFactorCodeDto) {
        return { data: { recovery_codes: await this.action.confirm(this.actorId(), dto.code) } };
    }

    @Post('disable')
    @HttpCode(200)
    @RouteName('api.auth.user.two-factor.disable')
    @ApiOperation({ summary: 'Disable two-factor (requires a valid code)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async disable(@Body() dto: TwoFactorCodeDto) {
        await this.action.disable(this.actorId(), dto.code);
        return { data: { success: true } };
    }

    @Post('recovery-codes')
    @HttpCode(200)
    @Header('Cache-Control', 'no-store')
    @RouteName('api.auth.user.two-factor.recovery-codes')
    @ApiOperation({ summary: 'Regenerate recovery codes (requires a valid code, no-store)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async recoveryCodes(@Body() dto: TwoFactorCodeDto) {
        return { data: { recovery_codes: await this.action.regenerateRecoveryCodes(this.actorId(), dto.code) } };
    }
}
