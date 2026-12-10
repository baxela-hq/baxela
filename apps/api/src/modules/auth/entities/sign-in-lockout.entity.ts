// Port of Modules\Auth\Models\SignInLockout (auth_sign_in_lockouts; keyed by a
// 64-char email hash — no id column).
import { Column, Entity, PrimaryColumn } from 'typeorm';

export const SIGN_IN_LOCKOUT_COLUMNS = {
    TABLE: 'auth_sign_in_lockouts',
    EMAIL_HASH: 'email_hash',
    FAILED_ATTEMPTS: 'failed_attempts',
    LAST_FAILED_AT: 'last_failed_at',
    LOCKED_UNTIL: 'locked_until',
    LOCKED_AT: 'locked_at',
    CREATED_AT: 'created_at',
    UPDATED_AT: 'updated_at',
} as const;

@Entity(SIGN_IN_LOCKOUT_COLUMNS.TABLE)
export class SignInLockout {
    static platformTier(): boolean {
        return true;
    }

    /** Type-only: satisfies TenantRepository's TenantScopedEntity. */
    declare tenantId?: number | null;

    @PrimaryColumn({ name: SIGN_IN_LOCKOUT_COLUMNS.EMAIL_HASH, type: 'char', length: 64 })
    declare emailHash: string;

    @Column({ name: SIGN_IN_LOCKOUT_COLUMNS.FAILED_ATTEMPTS, type: 'bigint', default: () => "'0'" })
    declare failedAttempts: string;

    @Column({ name: SIGN_IN_LOCKOUT_COLUMNS.LAST_FAILED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare lastFailedAt: Date | null;

    @Column({ name: SIGN_IN_LOCKOUT_COLUMNS.LOCKED_UNTIL, type: 'timestamp', precision: 0, nullable: true })
    declare lockedUntil: Date | null;

    @Column({ name: SIGN_IN_LOCKOUT_COLUMNS.LOCKED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare lockedAt: Date | null;

    @Column({ name: SIGN_IN_LOCKOUT_COLUMNS.CREATED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare createdAt: Date | null;

    @Column({ name: SIGN_IN_LOCKOUT_COLUMNS.UPDATED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare updatedAt: Date | null;
}