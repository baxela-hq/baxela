// Port of Schemas\TenantMembership\TenantMembershipSchema + model.
// Installation-level for reads (the gateway lists a user's memberships across
// stores); writes stay tenant-confined by the action + tenant stamp.
import { Column, Entity } from 'typeorm';
import { PK_AND_TIMESTAMPS, TENANT_COLUMN } from '../../../core/entities/columns';
import { BaseEntity } from '../../../core/entities/base.entity';

export const TENANT_MEMBERSHIP_COLUMNS = {
    TABLE: 'tenant_memberships',
    ...PK_AND_TIMESTAMPS,
    ...TENANT_COLUMN,
    USER_ID: 'user_id',
    STATUS: 'status',
    IS_OWNER: 'is_owner',
    JOINED_AT: 'joined_at',
} as const;

@Entity(TENANT_MEMBERSHIP_COLUMNS.TABLE)
export class TenantMembership extends BaseEntity {
    static platformTier(): boolean {
        return true;
    }

    /** Writes are tenant-confined (§6.5 Category 2): the repository stamps
     * null tenant_ids from the context tenant and refuses writes outside
     * MODE_TENANT or rows of another store (Laravel's booted() hooks). */
    static confineTenantWrites(): boolean {
        return true;
    }

    @Column({ name: TENANT_MEMBERSHIP_COLUMNS.TENANT_ID, type: 'bigint' })
    declare tenantId: number;

    @Column({ name: TENANT_MEMBERSHIP_COLUMNS.USER_ID, type: 'bigint' })
    declare userId: number;

    @Column({ type: 'varchar', length: 20, default: 'active' })
    declare status: string;

    @Column({ name: TENANT_MEMBERSHIP_COLUMNS.IS_OWNER, type: 'boolean', default: false })
    declare isOwner: boolean;

    @Column({ name: TENANT_MEMBERSHIP_COLUMNS.JOINED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare joinedAt: Date | null;
}