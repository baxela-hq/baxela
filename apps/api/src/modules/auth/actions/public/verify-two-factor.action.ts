// Port of Modules\Auth\Actions\Public\Auth\VerifyTwoFactorAction (S.1 D6/D8).
// Sequence: pre-lock lookup → transactional { lock user (D17) → lock challenge
// → verify TOTP (replay guard D8) or a recovery code (D5) → consume → ISSUE
// TOKEN under the user lock } → after commit dispatch events. A failed code
// increments the counter OUTSIDE the transaction (a throw would roll it back).
import { Injectable } from '@nestjs/common';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { TenantGateway } from '../../../../core/gateways/interfaces/tenant.gateway';
import { challengeInvalid, invalidCode } from '../../support/two-factor-errors';
import type { SignInSuccess } from './sign-in.action';
import { CompleteAuthenticationAction } from './complete-authentication.action';
import { TwoFactorChallengeService } from '../../support/two-factor-challenge.service';
import { TwoFactorService } from '../../support/two-factor.service';
import { TwoFactorStateService } from '../../support/two-factor-state.service';
import { AuthUserRepository } from '../../repositories/user.repository';
import type { Tx } from '../../support/tx';

@Injectable()
export class VerifyTwoFactorAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly challenges: TwoFactorChallengeService,
        private readonly twoFactor: TwoFactorService,
        private readonly state: TwoFactorStateService,
        private readonly complete: CompleteAuthenticationAction,
        private readonly registry: GatewayRegistry,
    ) {}

    async handle(challengeToken: string, code: string): Promise<SignInSuccess> {
        const userId = await this.challenges.userIdFor(challengeToken);
        if (userId === null) throw challengeInvalid();

        const outcome = await this.users.manager.transaction(async (m: Tx) => {
            const state = await this.state.lockForUpdateTx(m, userId); // D17 user lock
            const challenge = await this.challenges.lockAndValidateTx(m, userId, challengeToken, 'sign_in');
            if (challenge === null) return { status: 'invalid_challenge' as const };

            const totp = this.twoFactor.verifyCode(state.secret, code, state.lastUsedStep);
            let verifiedStep: number | null = totp?.step ?? null;
            if (verifiedStep === null) {
                const recovery = this.twoFactor.verifyAndConsumeRecoveryCode(state.recoveryHashes, code);
                if (recovery.matched) {
                    verifiedStep = -1;
                    await this.state.saveTx(m, userId, { recoveryHashes: recovery.remaining });
                }
            }
            if (verifiedStep === null) return { status: 'invalid_code' as const, tokenHash: challenge.tokenHash };

            // D8: TOTP acceptance records the matched step (recovery codes do not).
            if (verifiedStep >= 0) await this.state.saveTx(m, userId, { lastUsedStep: verifiedStep });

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
                email: state.email,
                emailVerifiedAt: state.emailVerifiedAt,
                isActive: state.isActive,
                comment: state.comment,
            };
        });

        if (outcome.status === 'invalid_challenge') throw challengeInvalid();
        if (outcome.status === 'invalid_code') {
            await this.challenges.recordFailure(outcome.tokenHash);
            throw invalidCode();
        }

        const tenants = this.registry.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
        const memberships = await tenants.membershipsFor(userId);
        const subject = { id: userId, email: outcome.email, isActive: outcome.isActive };
        this.complete.dispatchEvents(subject, outcome.context, outcome.tokenResult.device_is_new);

        return {
            user: {
                id: String(userId),
                email: outcome.email,
                email_verified_at: outcome.emailVerifiedAt,
                is_active: outcome.isActive,
                comment: outcome.comment,
            },
            token: outcome.tokenResult.token,
            memberships,
            active_tenant: memberships.length === 1 ? memberships[0]! : null,
            device_is_new: outcome.tokenResult.device_is_new,
        };
    }
}
