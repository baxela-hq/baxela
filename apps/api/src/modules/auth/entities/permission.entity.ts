// Port of Modules\Auth\Models\Permission (auth_permissions).
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../core/entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../../../core/entities/columns';

export const AUTH_PERMISSION_COLUMNS = {
    TABLE: 'auth_permissions',
    ...PK_AND_TIMESTAMPS,
    NAME: 'name',
    GUARD_NAME: 'guard_name',
} as const;

@Entity(AUTH_PERMISSION_COLUMNS.TABLE)
export class AuthPermission extends BaseEntity {
    static platformTier(): boolean {
        return true;
    }

    /** Type-only: satisfies TenantRepository's TenantScopedEntity. */
    declare tenantId?: number | null;

    @Column({ type: 'varchar', length: 255 })
    declare name: string;

    @Column({ name: AUTH_PERMISSION_COLUMNS.GUARD_NAME, type: 'varchar', length: 255 })
    declare guardName: string;
}