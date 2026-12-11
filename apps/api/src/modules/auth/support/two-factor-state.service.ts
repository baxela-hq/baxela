// Encrypted access to the user's 2FA columns (port of the User model's
// `encrypted` / `encrypted:array` casts for two_factor_secret /
// two_factor_recovery_codes). Plaintext never leaves this service except as
// the generated material the caller shows ONCE.
import { Injectable, NotFoundException } from '@nestjs/common';
import { Encrypter } from '../../../core/crypto/encrypter.service';
import { AuthUserRepository } from '../repositories/user.repository';
import type { Tx } from './tx';

export interface TwoFactorState {
    id: number;
    email: string;
    emailVerifiedAt: Date | null;
    isActive: boolean;
    comment: string | null;
    secret: string | null;
    confirmedAt: Date | null;
    lastUsedStep: number | null;
    recoveryHashes: string[] | null;
}

const COLUMNS =
    'id, email, email_verified_at, is_active, comment, two_factor_secret, two_factor_confirmed_at, two_factor_last_used_step, two_factor_recovery_codes';

export interface TwoFactorStatePatch {
    secret?: string | null;
    recoveryHashes?: string[] | null;
    confirmedAt?: Date | null;
    lastUsedStep?: number | null;
}

@Injectable()
export class TwoFactorStateService {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly encrypter: Encrypter,
    ) {}

    private map(row: Record<string, unknown>): TwoFactorState {
        return {
            id: Number(row['id']),
            email: String(row['email']),
            emailVerifiedAt: row['email_verified_at'] === null ? null : new Date(row['email_verified_at'] as string),
            isActive: Boolean(row['is_active']),
            comment: row['comment'] === null ? null : String(row['comment']),
            secret: row['two_factor_secret'] === null ? null : this.encrypter.decrypt(String(row['two_factor_secret'])),
            confirmedAt: row['two_factor_confirmed_at'] === null ? null : new Date(row['two_factor_confirmed_at'] as string),
            lastUsedStep: row['two_factor_last_used_step'] === null ? null : Number(row['two_factor_last_used_step']),
            recoveryHashes: this.encrypter.decryptJson<string[]>(row['two_factor_recovery_codes'] as string | null),
        };
    }

    async read(userId: number): Promise<TwoFactorState | null> {
        const rows = (await this.users.query(`SELECT ${COLUMNS} FROM auth_users WHERE id = $1`, [userId])) as Array<
            Record<string, unknown>
        >;
        return rows.length > 0 ? this.map(rows[0]!) : null;
    }

    /** D17: lock the user row and read the 2FA state under it. */
    async lockForUpdateTx(m: Tx, userId: number): Promise<TwoFactorState> {
        const rows = (await m.query(`SELECT ${COLUMNS} FROM auth_users WHERE id = $1 FOR UPDATE`, [
            userId,
        ])) as Array<Record<string, unknown>>;
        if (rows.length === 0) throw new NotFoundException();
        return this.map(rows[0]!);
    }

    async saveTx(m: Tx, userId: number, patch: TwoFactorStatePatch): Promise<void> {
        const sets: string[] = [];
        const params: unknown[] = [];
        const set = (column: string, value: unknown): void => {
            params.push(value);
            sets.push(`${column} = $${params.length}`);
        };
        if ('secret' in patch) set('two_factor_secret', patch.secret == null ? null : this.encrypter.encrypt(patch.secret));
        if ('recoveryHashes' in patch) {
            set('two_factor_recovery_codes', patch.recoveryHashes == null ? null : this.encrypter.encryptJson(patch.recoveryHashes));
        }
        if ('confirmedAt' in patch) set('two_factor_confirmed_at', patch.confirmedAt ?? null);
        if ('lastUsedStep' in patch) set('two_factor_last_used_step', patch.lastUsedStep ?? null);
        if (sets.length === 0) return;
        sets.push('updated_at = now()');
        params.push(userId);
        await m.query(`UPDATE auth_users SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
    }
}
