// Port of Modules\Auth\Models\User (auth_users). Installation-level (§4.4):
// platformTier() lets the platform repositories read it without a tenant scope.
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../core/entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../../../core/entities/columns';

export const USER_COLUMNS = {
    TABLE: 'auth_users',
    ...PK_AND_TIMESTAMPS,
    EMAIL: 'email',
    EMAIL_VERIFIED_AT: 'email_verified_at',
    PASSWORD: 'password',
    IS_ACTIVE: 'is_active',
    COMMENT: 'comment',
    TWO_FACTOR_SECRET: 'two_factor_secret',
    TWO_FACTOR_RECOVERY_CODES: 'two_factor_recovery_codes',
    TWO_FACTOR_CONFIRMED_AT: 'two_factor_confirmed_at',
    TWO_FACTOR_LAST_USED_STEP: 'two_factor_last_used_step',
    REMEMBER_TOKEN: 'remember_token',
} as const;

@Entity(USER_COLUMNS.TABLE)
export class User extends BaseEntity {
    static platformTier(): boolean {
        return true;
    }

    /** Type-only: satisfies TenantRepository's TenantScopedEntity (auth_users
     * has no tenant_id column — installation-level, §4.4). */
    declare tenantId?: number | null;

    @Column({ type: 'varchar', length: 255 })
    declare email: string;

    @Column({ name: USER_COLUMNS.EMAIL_VERIFIED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare emailVerifiedAt: Date | null;

    @Column({ type: 'varchar', length: 255 })
    declare password: string;

    @Column({ name: USER_COLUMNS.IS_ACTIVE, type: 'boolean', default: false })
    declare isActive: boolean;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare comment: string | null;

    @Column({ name: USER_COLUMNS.TWO_FACTOR_SECRET, type: 'text', nullable: true })
    declare twoFactorSecret: string | null;

    @Column({ name: USER_COLUMNS.TWO_FACTOR_RECOVERY_CODES, type: 'text', nullable: true })
    declare twoFactorRecoveryCodes: string | null;

    @Column({ name: USER_COLUMNS.TWO_FACTOR_CONFIRMED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare twoFactorConfirmedAt: Date | null;

    @Column({ name: USER_COLUMNS.TWO_FACTOR_LAST_USED_STEP, type: 'bigint', nullable: true })
    declare twoFactorLastUsedStep: string | null;

    @Column({ name: USER_COLUMNS.REMEMBER_TOKEN, type: 'varchar', length: 100, nullable: true })
    declare rememberToken: string | null;
}