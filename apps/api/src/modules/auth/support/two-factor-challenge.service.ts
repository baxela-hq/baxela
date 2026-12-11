// Port of Modules\Auth\Support\TwoFactor\TwoFactorChallengeService (S.1
// D4/D6/D9/D17). Token = 32 random bytes hex (shown once); only its SHA-256 is
// stored (PK). Context is encrypted at rest (D16 — cart_token is a bearer
// credential). Issue/consume/validate take an explicit Tx so the caller's
// user-first lock order (D17) is honoured.
import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { Encrypter } from '../../../core/crypto/encrypter.service';
import { AuthUserRepository } from '../repositories/user.repository';
import type { Tx } from './tx';

const TABLE = 'auth_two_factor_challenges';
export const MAX_FAILED_ATTEMPTS = 5;
export const MAX_ACTIVE_SIGN_IN = 3;
export const SIGN_IN_TTL_MINUTES = 5;
export const ENROLLMENT_TTL_MINUTES = 10;

export type ChallengeType = 'sign_in' | 'enrollment';

export interface ChallengeRow {
    tokenHash: string;
    userId: number;
    type: string;
    context: SignInContext | null;
    failedAttempts: number;
}

export interface SignInContext {
    device_name?: string;
    remember?: boolean;
    cart_token?: string | null;
}

@Injectable()
export class TwoFactorChallengeService {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly encrypter: Encrypter,
    ) {}

    private hash(raw: string): string {
        return createHash('sha256').update(raw).digest('hex');
    }

    private isRawToken(raw: string): boolean {
        return /^[a-f0-9]{64}$/.test(raw);
    }

    /** D17 pre-lock lookup — the user id behind a token, no lock. */
    async userIdFor(rawToken: string): Promise<number | null> {
        if (!this.isRawToken(rawToken)) return null;
        const rows = (await this.users.query(`SELECT user_id FROM ${TABLE} WHERE token_hash = $1`, [
            this.hash(rawToken),
        ])) as Array<{ user_id: string }>;
        return rows.length > 0 ? Number(rows[0]!.user_id) : null;
    }

    /** Issue a challenge; the caller's Tx MUST already hold the user-row lock. */
    async issueTx(m: Tx, userId: number, type: ChallengeType, context: SignInContext): Promise<string> {
        const active = (await m.query(
            `SELECT token_hash FROM ${TABLE}
             WHERE user_id = $1 AND type = $2 AND consumed_at IS NULL AND expires_at > now()
             ORDER BY created_at ASC`,
            [userId, type],
        )) as Array<{ token_hash: string }>;

        if (type === 'enrollment' && active.length >= 1) {
            // D9: a new enrollment challenge invalidates the previous.
            await m.query(
                `UPDATE ${TABLE} SET consumed_at = now(), context = NULL
                 WHERE user_id = $1 AND type = $2 AND consumed_at IS NULL`,
                [userId, type],
            );
        } else if (type === 'sign_in' && active.length >= MAX_ACTIVE_SIGN_IN) {
            // D9: max 3 sign-in — invalidate the oldest.
            await m.query(`UPDATE ${TABLE} SET consumed_at = now(), context = NULL WHERE token_hash = $1`, [
                active[0]!.token_hash,
            ]);
        }

        const raw = randomBytes(32).toString('hex');
        const ttl = type === 'enrollment' ? ENROLLMENT_TTL_MINUTES : SIGN_IN_TTL_MINUTES;
        await m.query(
            `INSERT INTO ${TABLE} (token_hash, user_id, type, context, failed_attempts, expires_at, created_at, updated_at)
             VALUES ($1, $2, $3, $4, 0, $5, now(), now())`,
            [this.hash(raw), userId, type, this.encrypter.encryptJson(context), new Date(Date.now() + ttl * 60_000)],
        );
        return raw;
    }

    /** Wrap issueTx in its own transaction (locks the user row first, D17). */
    async issue(userId: number, type: ChallengeType, context: SignInContext): Promise<string> {
        return this.users.manager.transaction(async (m) => {
            await m.query(`SELECT id FROM auth_users WHERE id = $1 FOR UPDATE`, [userId]);
            return this.issueTx(m, userId, type, context);
        });
    }

    /** Lock + revalidate under the caller's lock (D6): returns null on any failure. */
    async lockAndValidateTx(m: Tx, userId: number, rawToken: string, expectedType: ChallengeType): Promise<ChallengeRow | null> {
        if (!this.isRawToken(rawToken)) return null;
        const rows = (await m.query(
            `SELECT token_hash, user_id, type, context, failed_attempts, expires_at, consumed_at
             FROM ${TABLE} WHERE token_hash = $1 AND user_id = $2 FOR UPDATE`,
            [this.hash(rawToken), userId],
        )) as Array<Record<string, unknown>>;
        if (rows.length === 0) return null;
        const row = rows[0]!;
        if (row['type'] !== expectedType) return null;
        if (row['consumed_at'] !== null) return null;
        if (new Date(row['expires_at'] as string).getTime() <= Date.now()) return null;
        if (Number(row['failed_attempts']) >= MAX_FAILED_ATTEMPTS) return null;
        return {
            tokenHash: String(row['token_hash']),
            userId: Number(row['user_id']),
            type: String(row['type']),
            context: this.encrypter.decryptJson<SignInContext>(row['context'] as string | null),
            failedAttempts: Number(row['failed_attempts']),
        };
    }

    async consumeTx(m: Tx, tokenHash: string): Promise<void> {
        await m.query(`UPDATE ${TABLE} SET consumed_at = now(), context = NULL WHERE token_hash = $1`, [tokenHash]);
    }

    async invalidateAllForUserTx(m: Tx, userId: number): Promise<void> {
        await m.query(
            `UPDATE ${TABLE} SET consumed_at = now(), context = NULL WHERE user_id = $1 AND consumed_at IS NULL`,
            [userId],
        );
    }

    /** Record a failed attempt OUTSIDE the rolled-back transaction (D6). */
    async recordFailure(tokenHash: string): Promise<void> {
        await this.users.query(`UPDATE ${TABLE} SET failed_attempts = failed_attempts + 1 WHERE token_hash = $1`, [
            tokenHash,
        ]);
    }
}
