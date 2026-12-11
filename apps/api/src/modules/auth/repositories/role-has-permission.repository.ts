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

    /** $role->permissions (RoleResource pairs id+name). */
    async permissionsOfRole(roleId: number): Promise<Array<{ id: number; name: string }>> {
        const rows = (await this.query(
            `SELECT p.id, p.name FROM auth_permissions p
             JOIN ${ROLE_HAS_PERMISSION_COLUMNS.TABLE} rhp ON rhp.permission_id = p.id
             WHERE rhp.role_id = $1 ORDER BY p.id`,
            [roleId],
        )) as Array<{ id: string; name: string }>;
        return rows.map((r) => ({ id: Number(r.id), name: r.name }));
    }
}
