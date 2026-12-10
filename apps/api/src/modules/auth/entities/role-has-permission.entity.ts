// Port of the spatie role_has_permissions pivot.
import { Entity, PrimaryColumn } from 'typeorm';

export const ROLE_HAS_PERMISSION_COLUMNS = {
    TABLE: 'auth_role_has_permissions',
    PERMISSION_ID: 'permission_id',
    ROLE_ID: 'role_id',
} as const;

@Entity(ROLE_HAS_PERMISSION_COLUMNS.TABLE)
export class RoleHasPermission {
    static platformTier(): boolean {
        return true;
    }

    /** Type-only: satisfies TenantRepository's TenantScopedEntity. */
    declare tenantId?: number | null;

    @PrimaryColumn({ name: ROLE_HAS_PERMISSION_COLUMNS.PERMISSION_ID, type: 'bigint' })
    declare permissionId: string;

    @PrimaryColumn({ name: ROLE_HAS_PERMISSION_COLUMNS.ROLE_ID, type: 'bigint' })
    declare roleId: string;
}