// Port of Schemas\TenantDomain\TenantDomainSchema + model. Installation-level
// metadata (read through the gateway for identification).
import { Column, Entity } from 'typeorm';
import { PK_AND_TIMESTAMPS, TENANT_COLUMN } from '../../../core/entities/columns';
import { BaseEntity } from '../../../core/entities/base.entity';

export const TENANT_DOMAIN_COLUMNS = {
    TABLE: 'tenant_domains',
    ...PK_AND_TIMESTAMPS,
    ...TENANT_COLUMN,
    DOMAIN: 'domain',
    STATUS: 'status',
    IS_PRIMARY: 'is_primary',
    VERIFIED_AT: 'verified_at',
    VERIFICATION_TOKEN_HASH: 'verification_token_hash',
    VERIFICATION_METHOD: 'verification_method',
    VERIFICATION_EXPIRES_AT: 'verification_expires_at',
    RELEASED_AT: 'released_at',
    COOLING_OFF_UNTIL: 'cooling_off_until',
} as const;

@Entity(TENANT_DOMAIN_COLUMNS.TABLE)
export class TenantDomain extends BaseEntity {
    static platformTier(): boolean {
        return true;
    }

    @Column({ name: TENANT_DOMAIN_COLUMNS.TENANT_ID, type: 'bigint' })
    declare tenantId: number;

    @Column({ type: 'varchar', length: 255 })
    declare domain: string;

    @Column({ type: 'varchar', length: 20, default: 'pending' })
    declare status: string;

    @Column({ name: TENANT_DOMAIN_COLUMNS.IS_PRIMARY, type: 'boolean', default: false })
    declare isPrimary: boolean;

    @Column({ name: TENANT_DOMAIN_COLUMNS.VERIFIED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare verifiedAt: Date | null;

    @Column({ name: TENANT_DOMAIN_COLUMNS.VERIFICATION_TOKEN_HASH, type: 'varchar', length: 64, nullable: true })
    declare verificationTokenHash: string | null;

    @Column({ name: TENANT_DOMAIN_COLUMNS.VERIFICATION_METHOD, type: 'varchar', length: 10, nullable: true })
    declare verificationMethod: string | null;

    @Column({ name: TENANT_DOMAIN_COLUMNS.VERIFICATION_EXPIRES_AT, type: 'timestamp', precision: 0, nullable: true })
    declare verificationExpiresAt: Date | null;

    @Column({ name: TENANT_DOMAIN_COLUMNS.RELEASED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare releasedAt: Date | null;

    @Column({ name: TENANT_DOMAIN_COLUMNS.COOLING_OFF_UNTIL, type: 'timestamp', precision: 0, nullable: true })
    declare coolingOffUntil: Date | null;
}