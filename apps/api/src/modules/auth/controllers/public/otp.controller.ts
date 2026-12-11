// Ports of the Public\Auth OTP controllers — signup + account-activation +
// password-reset. All render DefaultResource ({data:{message}}).
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import {
    RequestActivationDto,
    RequestResetDto,
    SignUpDto,
    VerifyActivationDto,
    VerifyResetDto,
} from '../../dto/otp.dto';
import {
    RequestAccountActivationAction,
    RequestPasswordResetAction,
    SignUpAction,
    VerifyAccountActivationAction,
    VerifyPasswordResetAction,
} from '../../actions/public/otp.actions';

const PROCESSED = { data: { message: 'Request Processed Successfully' } };

@ApiTags('Auth (public)')
@Controller({ path: 'auth/public/auth', version: '1' })
export class OtpController {
    constructor(
        private readonly signUp: SignUpAction,
        private readonly requestActivation: RequestAccountActivationAction,
        private readonly verifyActivation: VerifyAccountActivationAction,
        private readonly requestReset: RequestPasswordResetAction,
        private readonly verifyReset: VerifyPasswordResetAction,
    ) {}

    @Post('signup')
    @HttpCode(201)
    @RouteName('api.auth.public.auth.signup')
    @ApiOperation({ summary: 'Sign up (throttle:auth-sign-up)' })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async signup(@Body() dto: SignUpDto) {
        await this.signUp.handle(dto);
        return PROCESSED;
    }

    @Post('account-activation/request')
    @HttpCode(200)
    @RouteName('api.auth.public.auth.account-activation.request')
    @ApiOperation({ summary: 'Request an activation OTP (throttle:auth-otp-request)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async requestActivationOtp(@Body() dto: RequestActivationDto) {
        await this.requestActivation.handle(dto);
        return PROCESSED;
    }

    @Post('account-activation/verify')
    @HttpCode(200)
    @RouteName('api.auth.public.auth.account-activation.verify')
    @ApiOperation({ summary: 'Verify an activation OTP (throttle:auth-otp-verify)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async verifyActivationOtp(@Body() dto: VerifyActivationDto) {
        await this.verifyActivation.handle(dto);
        return PROCESSED;
    }

    @Post('reset-password/request')
    @HttpCode(200)
    @RouteName('api.auth.public.auth.reset-password.request')
    @ApiOperation({ summary: 'Request a password-reset OTP (throttle:auth-otp-request)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async requestResetOtp(@Body() dto: RequestResetDto) {
        await this.requestReset.handle(dto);
        return PROCESSED;
    }

    @Post('reset-password/verify')
    @HttpCode(200)
    @RouteName('api.auth.public.auth.reset-password.verify')
    @ApiOperation({ summary: 'Verify a reset OTP and set the password (throttle:auth-otp-verify)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async verifyResetOtp(@Body() dto: VerifyResetDto) {
        await this.verifyReset.handle(dto);
        return PROCESSED;
    }
}
