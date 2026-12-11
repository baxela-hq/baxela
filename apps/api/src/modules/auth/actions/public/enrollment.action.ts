// Port of Modules\Auth\Actions\Public\Auth\CompleteTwoFactorEnrollmentAction
// (S.1 D9/D14) — the forced-enrollment flow for a challenge holder with no
// bearer token. secret() generates/replaces the unconfirmed secret under the
// user lock; confirm() runs the D6 sequence (verify TOTP + replay guard, set
// confirmed_at + recovery codes, consume, issue the token inside the tx).
import { Injectable } from '@nestjs/common';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { TenantGateway } from '../../../../core/gateways/interfaces/tenant.gateway';
import { alreadyEnrolled, challengeInvalid, invalidCode, notEnrolled } from '../../support/two-factor-errors';
import { AuthUserRepository } from '../../repositories/user.repository';
import { CompleteAuthenticationAction } from './complete-authentication.action';
import { TwoFactorChallengeService } from '../../support/two-factor-challenge.service';
import { TwoFactorService } from '../../support/two-factor.service';
import { TwoFactorStateService } from '../../support/two-factor-state.service';

export interface EnrollmentSecret {
    secret: string;
    qr_code_uri: string;
}

export interface EnrollmentConfirmed {
    token: string;
    user: { id: number; email: string; email_verified_at: Date | null; is_active: boolean; comment: string | null };
    recovery_codes: string[];
    memberships: Awaited<ReturnType<TenantGateway['membershipsFor']>>;
    active_tenant: Awaited<ReturnType<TenantGateway['membershipsFor']>>[number] | null;
    device_is_new: boolean;
}

@Injectable()
export class CompleteTwoFactorEnrollmentAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly challenges: TwoFactorChallengeService,
        private readonly twoFactor: TwoFactorService,
        private readonly state: TwoFactorStateService,
        private readonly complete: CompleteAuthenticationAction,
        private readonly registry: GatewayRegistry,
    ) {}

    /** Step 1: generate the secret + QR for the challenge holder. */
    async secret(challengeToken: string): Promise<EnrollmentSecret> {
        const userId = await this.challenges.userIdFor(challengeToken);
        if (userId === null) throw challengeInvalid();

        return this.users.manager.transaction(async (m) => {
            const state = await this.state.lockForUpdateTx(m, userId); // D17
            const challenge = await this.challenges.lockAndValidateTx(m, userId, challengeToken, 'enrollment');
            if (challenge === null) throw challengeInvalid();
            if (state.confirmedAt !== null) throw alreadyEnrolled();

            // D14: a re-called enable replaces the unconfirmed secret.
            const secret = this.twoFactor.generateSecret();
            await this.state.saveTx(m, userId, { secret });
            return { secret, qr_code_uri: await this.twoFactor.qrCodeUri(secret, state.email) };
        });
    }

    /** Step 2: confirm with a TOTP code — enrollment + sign-in atomically. */
    async confirm(challengeToken: string, code: string): Promise<EnrollmentConfirmed> {
        const userId = await this.challenges.userIdFor(challengeToken);
        if (userId === null) throw challengeInvalid();

        const outcome = await this.users.manager.transaction(async (m) => {
            const state = await this.state.lockForUpdateTx(m, userId); // D17
            const challenge = await this.challenges.lockAndValidateTx(m, userId, challengeToken, 'enrollment');
            if (challenge === null) return { status: 'invalid_challenge' as const };
            if (state.confirmedAt !== null) return { status: 'already_enrolled' as const };
            if (state.secret === null) return { status: 'secret_missing' as const };

            const totp = this.twoFactor.verifyCode(state.secret, code, state.lastUsedStep);
            if (totp === null) return { status: 'invalid_code' as const, tokenHash: challenge.tokenHash };

            const codes = this.twoFactor.generateRecoveryCodes();
            await this.state.saveTx(m, userId, {
                recoveryHashes: this.twoFactor.hashRecoveryCodes(codes),
                confirmedAt: new Date(),
                lastUsedStep: totp.step,
            });

            const context = challenge.context ?? {};
            await this.challenges.consumeTx(m, challenge.tokenHash);
            const tokenResult = await this.complete.begin(
                { id: userId, email: state.email, isActive: state.isActive },
                context,
                m,
            );
            return {
                status: 'success' as const,
                tokenResult,
                context,
                codes,
                email: state.email,
                emailVerifiedAt: state.emailVerifiedAt,
                isActive: state.isActive,
                comment: state.comment,
            };
        });

        if (outcome.status === 'invalid_challenge') throw challengeInvalid();
        if (outcome.status === 'already_enrolled') throw alreadyEnrolled();
        if (outcome.status === 'secret_missing') throw notEnrolled();
        if (outcome.status === 'invalid_code') {
            await this.challenges.recordFailure(outcome.tokenHash);
            throw invalidCode();
        }

        const tenants = this.registry.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
        const memberships = await tenants.membershipsFor(userId);
        const subject = { id: userId, email: outcome.email, isActive: outcome.isActive };
        this.complete.dispatchEvents(subject, outcome.context, outcome.tokenResult.device_is_new);

        return {
            token: outcome.tokenResult.token,
            user: {
                id: userId,
                email: outcome.email,
                email_verified_at: outcome.emailVerifiedAt,
                is_active: outcome.isActive,
                comment: outcome.comment,
            },
            recovery_codes: outcome.codes,
            memberships,
            active_tenant: memberships.length === 1 ? memberships[0]! : null,
            device_is_new: outcome.tokenResult.device_is_new,
        };
    }
}
