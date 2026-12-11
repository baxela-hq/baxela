// Port of Modules\Auth\Actions\User\TwoFactor\ManageTwoFactorAction (S.1 D7).
// Self-service status/enable/confirm/disable/regenerate — all mutations take
// the D17 user lock inside a transaction.
import { Injectable } from '@nestjs/common';
import { alreadyEnrolled, invalidCode, notEnrolled } from '../../support/two-factor-errors';
import { TwoFactorChallengeService } from '../../support/two-factor-challenge.service';
import { TwoFactorService } from '../../support/two-factor.service';
import { TwoFactorStateService } from '../../support/two-factor-state.service';
import { AuthUserRepository } from '../../repositories/user.repository';

export interface TwoFactorStatus {
    enrolled: boolean;
    confirmed_at: string | null;
    recovery_codes_remaining: number;
}

export interface TwoFactorSecret {
    secret: string;
    qr_code_uri: string;
}

@Injectable()
export class ManageTwoFactorAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly twoFactor: TwoFactorService,
        private readonly state: TwoFactorStateService,
        private readonly challenges: TwoFactorChallengeService,
    ) {}

    async status(userId: number): Promise<TwoFactorStatus> {
        const state = await this.state.read(userId);
        if (state === null) throw notEnrolled();
        return {
            enrolled: state.confirmedAt !== null,
            confirmed_at: state.confirmedAt === null ? null : state.confirmedAt.toISOString(),
            recovery_codes_remaining: this.twoFactor.remainingRecoveryCodes(state.recoveryHashes),
        };
    }

    /** Step 1: generate a secret + QR; stores it unconfirmed (replaces, D14). */
    async enable(userId: number): Promise<TwoFactorSecret> {
        return this.users.manager.transaction(async (m) => {
            const state = await this.state.lockForUpdateTx(m, userId);
            if (state.confirmedAt !== null) throw alreadyEnrolled();
            const secret = this.twoFactor.generateSecret();
            await this.state.saveTx(m, userId, { secret });
            return { secret, qr_code_uri: await this.twoFactor.qrCodeUri(secret, state.email) };
        });
    }

    /** Step 2: confirm with a TOTP code; sets confirmed_at + recovery codes. */
    async confirm(userId: number, code: string): Promise<string[]> {
        return this.users.manager.transaction(async (m) => {
            const state = await this.state.lockForUpdateTx(m, userId);
            if (state.confirmedAt !== null) throw alreadyEnrolled();
            if (state.secret === null) throw notEnrolled();
            const totp = this.twoFactor.verifyCode(state.secret, code, state.lastUsedStep);
            if (totp === null) throw invalidCode();
            const codes = this.twoFactor.generateRecoveryCodes();
            await this.state.saveTx(m, userId, {
                recoveryHashes: this.twoFactor.hashRecoveryCodes(codes),
                confirmedAt: new Date(),
                lastUsedStep: totp.step,
            });
            return codes;
        });
    }

    /** D11: requires a valid TOTP or recovery code; clears all + challenges. */
    async disable(userId: number, code: string): Promise<void> {
        await this.users.manager.transaction(async (m) => {
            const state = await this.state.lockForUpdateTx(m, userId);
            if (state.confirmedAt === null) throw notEnrolled();
            const verified = await this.verifyTotpOrRecovery(m, state, code);
            if (!verified) throw invalidCode();
            await this.state.saveTx(m, userId, {
                secret: null,
                recoveryHashes: null,
                confirmedAt: null,
                lastUsedStep: null,
            });
            await this.challenges.invalidateAllForUserTx(m, userId);
        });
    }

    /** Requires a valid code; replaces the recovery-code set. */
    async regenerateRecoveryCodes(userId: number, code: string): Promise<string[]> {
        return this.users.manager.transaction(async (m) => {
            const state = await this.state.lockForUpdateTx(m, userId);
            if (state.confirmedAt === null) throw notEnrolled();
            const verified = await this.verifyTotpOrRecovery(m, state, code);
            if (!verified) throw invalidCode();
            const codes = this.twoFactor.generateRecoveryCodes();
            await this.state.saveTx(m, userId, { recoveryHashes: this.twoFactor.hashRecoveryCodes(codes) });
            return codes;
        });
    }

    private async verifyTotpOrRecovery(
        m: Parameters<TwoFactorStateService['saveTx']>[0],
        state: Awaited<ReturnType<TwoFactorStateService['lockForUpdateTx']>>,
        code: string,
    ): Promise<boolean> {
        const totp = this.twoFactor.verifyCode(state.secret, code, state.lastUsedStep);
        if (totp !== null) {
            await this.state.saveTx(m, state.id, { lastUsedStep: totp.step });
            return true;
        }
        const recovery = this.twoFactor.verifyAndConsumeRecoveryCode(state.recoveryHashes, code);
        if (recovery.matched) {
            await this.state.saveTx(m, state.id, { recoveryHashes: recovery.remaining });
            return true;
        }
        return false;
    }
}
