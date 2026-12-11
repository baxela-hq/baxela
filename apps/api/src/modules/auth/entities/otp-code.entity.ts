// Port of Modules\Auth\Models\OtpCode (auth_otp_codes).
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../core/entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../../../core/entities/columns';

export const OTP_CODE_COLUMNS = {
    TABLE: 'auth_otp_codes',
    ...PK_AND_TIMESTAMPS,
    MOBILE: 'mobile',
    EMAIL: 'email',
    TYPE: 'type',
    ACTION: 'action',
    CODE: 'code',
    EXPIRES_AT: 'expires_at',
    IS_USED: 'is_used',
    ATTEMPTS: 'attempts',
} as const;

@Entity(OTP_CODE_COLUMNS.TABLE)
export class OtpCode extends BaseEntity {
    static platformTier(): boolean {
        return true;
    }

    /** Type-only: satisfies TenantRepository's TenantScopedEntity. */
    declare tenantId?: number | null;

    @Column({ type: 'varchar', length: 11, nullable: true })
    declare mobile: string | null;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare email: string | null;

    @Column({ type: 'varchar', length: 255 })
    declare type: string;

    @Column({ type: 'varchar', length: 255 })
    declare action: string;

    @Column({ type: 'varchar', length: 255 })
    declare code: string;

    @Column({ name: OTP_CODE_COLUMNS.EXPIRES_AT, type: 'timestamp', precision: 0 })
    declare expiresAt: Date;

    @Column({ name: OTP_CODE_COLUMNS.IS_USED, type: 'boolean', default: false })
    declare isUsed: boolean;

    @Column({ type: 'integer', default: 0 })
    declare attempts: number;
}