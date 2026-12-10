// Orchestrates the S.4 lockout row (hash keying) and owns the lockout error
// mapping. Port of SignInLockoutService's public surface, minus the cache gate
// (throughput-only, D1-rev4 — documented as not ported).
import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AUTH_CONFIG } from '../config';
import { SignInLockedException } from '../exceptions/auth.exception';
import { SignInLockoutRepository, type LockoutOutcome } from '../repositories/sign-in-lockout.repository';

@Injectable()
export class SignInLockoutService {
    constructor(private readonly rows: SignInLockoutRepository) {}

    /** SHA-256 of the canonical (lowercased/trimmed) email — raw addresses never hit keys/rows. */
    static emailKey(email: string): string {
        return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
    }

    async assertNotLocked(emailHash: string): Promise<void> {
        const { locked, retryAfterSeconds } = await this.rows.isLocked(emailHash);
        if (locked) this.throwLockedFor(retryAfterSeconds);
    }

    async recordFailure(emailHash: string): Promise<LockoutOutcome> {
        return this.rows.recordFailure(emailHash, AUTH_CONFIG.lockout.maxAttempts, AUTH_CONFIG.lockout.lockoutMinutes);
    }

    async clearAttempts(emailHash: string): Promise<LockoutOutcome> {
        return this.rows.clearAttempts(emailHash);
    }

    /** Re-read the row and throw the 429 (D2e/D2h — locked while in flight). */
    async throwLocked(emailHash: string): Promise<never> {
        const { retryAfterSeconds } = await this.rows.isLocked(emailHash);
        this.throwLockedFor(retryAfterSeconds);
    }

    private throwLockedFor(seconds: number): never {
        const safeSeconds = Math.max(1, seconds);
        throw new SignInLockedException(safeSeconds, Math.max(1, Math.ceil(safeSeconds / 60)));
    }
}
