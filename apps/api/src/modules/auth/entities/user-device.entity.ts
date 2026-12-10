// Port of Modules\Auth\Models\UserDevice (auth_user_devices).
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../core/entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../../../core/entities/columns';

export const USER_DEVICE_COLUMNS = {
    TABLE: 'auth_user_devices',
    ...PK_AND_TIMESTAMPS,
    USER_ID: 'user_id',
    DEVICE_NAME: 'device_name',
    FIRST_SEEN_AT: 'first_seen_at',
    LAST_SEEN_AT: 'last_seen_at',
} as const;

@Entity(USER_DEVICE_COLUMNS.TABLE)
export class UserDevice extends BaseEntity {
    static platformTier(): boolean {
        return true;
    }

    /** Type-only: satisfies TenantRepository's TenantScopedEntity. */
    declare tenantId?: number | null;

    @Column({ name: USER_DEVICE_COLUMNS.USER_ID, type: 'bigint' })
    declare userId: number;

    @Column({ name: USER_DEVICE_COLUMNS.DEVICE_NAME, type: 'varchar', length: 100 })
    declare deviceName: string;

    @Column({ name: USER_DEVICE_COLUMNS.FIRST_SEEN_AT, type: 'timestamp', precision: 0 })
    declare firstSeenAt: Date;

    @Column({ name: USER_DEVICE_COLUMNS.LAST_SEEN_AT, type: 'timestamp', precision: 0 })
    declare lastSeenAt: Date;
}