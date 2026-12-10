// Port of Modules\Auth\Models\TwoFactorChallenge
// (auth_two_factor_challenges; keyed by a 64-char token hash).
import { Column, Entity, PrimaryColumn } from 'typeorm';

export const TWO_FACTOR_CHALLENGE_COLUMNS = {
    TABLE: 'auth_two_factor_challenges',
    TOKEN_HASH: 'token_hash',
    USER_ID: 'user_id',
    TYPE: 'type',
    CONTEXT: 'context',
    FAILED_ATTEMPTS: 'failed_attempts',
    EXPIRES_AT: 'expires_at',
    CONSUMED_AT: 'consumed_at',
    CREATED_AT: 'created_at',
    UPDATED_AT: 'updated_at',
} as const;

@Entity(TWO_FACTOR_CHALLENGE_COLUMNS.TABLE)
export class TwoFactorChallenge {
    static platformTier(): boolean {
        return true;
    }

    @PrimaryColumn({ name: TWO_FACTOR_CHALLENGE_COLUMNS.TOKEN_HASH, type: 'char', length: 64 })
    declare tokenHash: string;

    @Column({ name: TWO_FACTOR_CHALLENGE_COLUMNS.USER_ID, type: 'bigint' })
    declare userId: number;

    @Column({ type: 'varchar', length: 255 })
    declare type: string;

    @Column({ type: 'text', nullable: true })
    declare context: string | null;

    @Column({ name: TWO_FACTOR_CHALLENGE_COLUMNS.FAILED_ATTEMPTS, type: 'bigint', default: () => "'0'" })
    declare failedAttempts: string;

    @Column({ name: TWO_FACTOR_CHALLENGE_COLUMNS.EXPIRES_AT, type: 'timestamp', precision: 0 })
    declare expiresAt: Date;

    @Column({ name: TWO_FACTOR_CHALLENGE_COLUMNS.CONSUMED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare consumedAt: Date | null;

    @Column({ name: TWO_FACTOR_CHALLENGE_COLUMNS.CREATED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare createdAt: Date | null;

    @Column({ name: TWO_FACTOR_CHALLENGE_COLUMNS.UPDATED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare updatedAt: Date | null;
}