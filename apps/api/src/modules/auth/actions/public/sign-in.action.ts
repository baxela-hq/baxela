// Port of Modules\Auth\Actions\Public\Auth\SignInAction (password path) +
// S.1 branch (challenge issue for enrolled / forced-super-admin) + the S.4
// lockout orchestration. Token issuance/events live in
// CompleteAuthenticationAction (shared with the 2FA path).
import { Injectable } from '@nestjs/common';
import { compareSync } from 'bcryptjs';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { AccessGateway } from '../../../../core/gateways/interfaces/access.gateway';
import type { TenantGateway, TenantMembershipSummaryDto } from '../../../../core/gateways/interfaces/tenant.gateway';
import { AUTH_CONFIG } from '../../config';
import { AccountNotActivatedException, InvalidCredentialsException } from '../../exceptions/auth.exception';
import type { SignInDto } from '../../dto/sign-in.dto';
import { AuthUserRepository, type AuthUserRow } from '../../repositories/user.repository';
import { SignInLockoutService } from '../../services/sign-in-lockout.service';
import type { SignInContext } from '../../support/two-factor-challenge.service';
import { TwoFactorChallengeService } from '../../support/two-factor-challenge.service';
import { CompleteAuthenticationAction } from './complete-authentication.action';

export interface SignInSuccess {
    user: {
        id: string | number;
        email: string;
        email_verified_at: Date | null;
        is_active: boolean;
        comment: string | null;
    };
    token: string;
    memberships: TenantMembershipSummaryDto[];
    active_tenant: TenantMembershipSummaryDto | null;
    device_is_new: boolean;
}

export type SignInOutcome =
    | { kind: 'success'; success: SignInSuccess }
    | { kind: 'two_factor'; challenge_token: string }
    | { kind: 'two_factor_enrollment'; challenge_token: string };

export interface SignInRequestBits {
    userAgent: string | undefined;
    cartToken: string | undefined;
}

@Injectable()
export class SignInAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly lockout: SignInLockoutService,
        private readonly challenges: TwoFactorChallengeService,
        private readonly complete: CompleteAuthenticationAction,
        private readonly registry: GatewayRegistry,
    ) {}

    async handle(dto: SignInDto, bits: SignInRequestBits): Promise<SignInOutcome> {
        const emailHash = SignInLockoutService.emailKey(dto.email);

        await this.lockout.assertNotLocked(emailHash);

        const user = await this.users.findAuthByEmail(dto.email);
        const passwordOk = user !== null && compareSync(dto.password, user.password);

        if (!passwordOk) {
            // D2e: the caller answers 429 when the lock was established while
            // this request was in flight, not the generic credentials error.
            if ((await this.lockout.recordFailure(emailHash)) === 'locked_while_in_flight') {
                await this.lockout.throwLocked(emailHash);
            }
            throw new InvalidCredentialsException();
        }

        // D2f/D2h: the password verified — wipe the counter; a concurrently
        // established lock stops the flow (a valid password is not permission).
        if ((await this.lockout.clearAttempts(emailHash)) === 'locked_while_in_flight') {
            await this.lockout.throwLocked(emailHash);
        }

        const authed = user as AuthUserRow;
        if (authed.email_verified_at === null) throw new AccountNotActivatedException();
        if (!authed.is_active) throw new AccountNotActivatedException();

        const context = this.buildContext(dto, bits);
        const userId = Number(authed.id);

        // S.1: 2FA branches. `auth.two_factor.enabled=false` removes the
        // challenge and forced enrollment entirely.
        if (AUTH_CONFIG.twoFactor.enabled && authed.two_factor_confirmed_at !== null) {
            const challengeToken = await this.challenges.issue(userId, 'sign_in', context);
            return { kind: 'two_factor', challenge_token: challengeToken };
        }
        if (AUTH_CONFIG.twoFactor.enabled && (await this.forcedEnrollment(userId))) {
            const challengeToken = await this.challenges.issue(userId, 'enrollment', context);
            return { kind: 'two_factor_enrollment', challenge_token: challengeToken };
        }

        const subject = { id: userId, email: authed.email, isActive: authed.is_active };
        const tokenResult = await this.complete.begin(subject, context);
        this.complete.dispatchEvents(subject, context, tokenResult.device_is_new);

        const tenants = this.registry.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
        const memberships = await tenants.membershipsFor(userId);
        return {
            kind: 'success',
            success: {
                user: authed,
                token: tokenResult.token,
                memberships,
                active_tenant: memberships.length === 1 ? memberships[0]! : null,
                device_is_new: tokenResult.device_is_new,
            },
        };
    }

    private async forcedEnrollment(userId: number): Promise<boolean> {
        if (!AUTH_CONFIG.twoFactor.forceSuperAdmin) return false;
        const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');
        return access.isPlatformSuperAdmin(userId);
    }

    /** BuildsSignInContext: validated device_name, remember default, cart token. */
    private buildContext(dto: SignInDto, bits: SignInRequestBits): SignInContext {
        const given = dto.device_name;
        const deviceName =
            typeof given === 'string' && given !== ''
                ? given.slice(0, 100)
                : (bits.userAgent ?? '').replace(/\s+/g, ' ').trim().slice(0, 100) || 'unknown-device';
        return {
            device_name: deviceName,
            remember: dto.remember ?? true,
            cart_token: bits.cartToken ?? null,
        };
    }
}
