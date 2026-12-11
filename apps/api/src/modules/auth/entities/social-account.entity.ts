// Port of Modules\Auth\Models\SocialAccount (auth_social_accounts).
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../core/entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../../../core/entities/columns';

export const SOCIAL_ACCOUNT_COLUMNS = {
    TABLE: 'auth_social_accounts',
    ...PK_AND_TIMESTAMPS,
    USER_ID: 'user_id',
    PROVIDER: 'provider',
    PROVIDER_USER_ID: 'provider_user_id',
} as const;

@Entity(SOCIAL_ACCOUNT_COLUMNS.TABLE)
export class SocialAccount extends BaseEntity {
    static platformTier(): boolean {
        return true;
    }

    /** Type-only: satisfies TenantRepository's TenantScopedEntity. */
    declare tenantId?: number | null;

    @Column({ name: SOCIAL_ACCOUNT_COLUMNS.USER_ID, type: 'bigint' })
    declare userId: number;

    @Column({ type: 'varchar', length: 32 })
    declare provider: string;

    @Column({ name: SOCIAL_ACCOUNT_COLUMNS.PROVIDER_USER_ID, type: 'varchar', length: 191 })
    declare providerUserId: string;
}