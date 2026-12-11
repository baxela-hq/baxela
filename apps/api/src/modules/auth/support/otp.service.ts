// Port of AbstractAction's OTP members + Utility::generateOtpCode. Codes are
// 6 digits (crypto-random), bcrypt-hashed at rest, 5-minute TTL, max 5 wrong
// attempts. Minting for unknown/already-verified addresses is a silent no-op
// (anti-enumeration); the 60-second resend throttle always applies to minting
// for a real unverified account.
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { compareSync, hashSync } from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { OtpRequestedEvent, UserEmailVerifiedEvent } from '../../../core/events/contracts/auth/auth.events';
import { InvalidOtpException, OtpTooManyRequestsException } from '../exceptions/auth.exception';
import { OtpCodeRepository } from '../repositories/otp-code.repository';
import { AuthUserRepository } from '../repositories/user.repository';

export const OTP_LENGTH = 6;
export type OtpAction = 'verify_email' | 'forgot_password';

export function generateOtpCode(length = OTP_LENGTH): string {
    return String(randomInt(0, 10 ** length)).padStart(length, '0');
}

@Injectable()
export class OtpService {
    constructor(
        private readonly otps: OtpCodeRepository,
        private readonly users: AuthUserRepository,
        private readonly events: EventEmitter2,
    ) {}

    /** errorIfOtpAlreadyActive — re-request within 60s of the last mint is refused. */
    async errorIfOtpAlreadyActive(email: string, action: OtpAction): Promise<void> {
        const latest = await this.otps.latestUnexpired(email, action);
        if (latest !== null && new Date(latest.created_at).getTime() + 60_000 > Date.now()) {
            throw new OtpTooManyRequestsException();
        }
    }

    /** storeOtp (hash at rest). */
    async storeOtp(email: string, action: OtpAction, plainCode: string): Promise<void> {
        await this.otps.store(email, 'email', action, hashSync(plainCode, 12));
    }

    /**
     * mintOtp anti-enumeration: returns null for an unknown or already-verified
     * address (no OTP minted, generic success); otherwise throttles, mints,
     * persists, and returns the plaintext code.
     */
    async mintOtp(email: string, action: OtpAction): Promise<string | null> {
        const user = await this.users.findAuthByEmail(email);
        if (user === null || user.email_verified_at !== null) return null;
        await this.errorIfOtpAlreadyActive(email, action);
        const code = generateOtpCode();
        await this.storeOtp(email, action, code);
        return code;
    }

    /** requestOtp: mint + dispatch OtpRequestedEvent (when a code was minted). */
    async requestOtp(email: string, action: OtpAction): Promise<void> {
        const code = await this.mintOtp(email, action);
        if (code === null) return;
        this.events.emit(OtpRequestedEvent.eventName(), new OtpRequestedEvent(email, code, action));
    }

    /** persistActivationOtp (IssuesActivationOtp): NO user lookup — signup persists before the user exists. */
    async persistActivationOtp(email: string): Promise<string> {
        await this.errorIfOtpAlreadyActive(email, 'verify_email');
        const code = generateOtpCode();
        await this.storeOtp(email, 'verify_email', code);
        return code;
    }

    /** errorIfOtpNotValidated + mark used (replay prevention). */
    async errorIfOtpNotValidated(email: string, action: OtpAction, submitted: string): Promise<void> {
        const record = await this.otps.latestActive(email, action);
        if (record === null || !compareSync(submitted, record.code)) {
            if (record !== null) await this.otps.recordFailedAttempt(record.id);
            throw new InvalidOtpException();
        }
        await this.otps.markUsed(record.id);
    }

    /** verifyOtp: validate, then mark verified + ACTIVE, then emit (activation). */
    async markVerifiedAndActive(email: string): Promise<void> {
        const user = await this.users.findAuthByEmail(email);
        if (user === null) return;
        const now = new Date();
        await this.users.query(
            `UPDATE auth_users SET email_verified_at = $2, is_active = true, updated_at = now() WHERE id = $1`,
            [user.id, now],
        );
        this.events.emit(
            UserEmailVerifiedEvent.eventName(),
            new UserEmailVerifiedEvent(Number(user.id), user.email, now.toISOString()),
        );
    }
}
