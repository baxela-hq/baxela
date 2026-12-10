import { TenantRepository } from '../../../core/db/tenant.repository';
import { RoleHasPermission, ROLE_HAS_PERMISSION_COLUMNS } from '../entities/role-has-permission.entity';

export class RoleHasPermissionRepository extends TenantRepository<RoleHasPermission> {
    /** $role->syncPermissions($ids) — replace the role's permission set. */
    async sync(roleId: number, permissionIds: number[]): Promise<void> {
        await this.query(`DELETE FROM ${ROLE_HAS_PERMISSION_COLUMNS.TABLE} WHERE role_id = $1`, [roleId]);
        if (permissionIds.length === 0) return;
        await this.query(
            `INSERT INTO ${ROLE_HAS_PERMISSION_COLUMNS.TABLE} (permission_id, role_id)
             SELECT unnest($1::bigint[]), $2`,
            [permissionIds.map((id) => String(id)), roleId],
        );
    }
}
