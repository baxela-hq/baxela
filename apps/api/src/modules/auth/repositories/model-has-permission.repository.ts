import { TenantRepository } from '../../../core/db/tenant.repository';
import { ModelHasPermission, MODEL_HAS_PERMISSION_COLUMNS } from '../entities/model-has-permission.entity';
import { AUTH_PERMISSION_COLUMNS } from '../entities/permission.entity';
import { MODEL_HAS_ROLE_COLUMNS } from '../entities/model-has-role.entity';
import { ROLE_HAS_PERMISSION_COLUMNS } from '../entities/role-has-permission.entity';

const PIVOT = MODEL_HAS_PERMISSION_COLUMNS.TABLE;
const PERMISSIONS = AUTH_PERMISSION_COLUMNS.TABLE;
const ROLE_PIVOT = MODEL_HAS_ROLE_COLUMNS.TABLE;
const ROLE_PERMISSIONS = ROLE_HAS_PERMISSION_COLUMNS.TABLE;

export class ModelHasPermissionRepository extends TenantRepository<ModelHasPermission> {
    /**
     * Port of spatie HasPermissions::getAllPermissions() under teams: the
     * distinct permission names the user holds directly (model_has_permissions,
     * active team) or via their roles (model_has_roles, active team), for one
     * guard. `tenantId` null = the platform/NULL team.
     */
    async permissionNamesForUser(userId: number, modelType: string, tenantId: number | null, guard: string): Promise<string[]> {
        const rows = (await this.query(
            `SELECT DISTINCT p.name FROM ${PERMISSIONS} AS p
             WHERE p.guard_name = $4 AND (
                 EXISTS (
                     SELECT 1 FROM ${PIVOT} AS mhp
                     WHERE mhp.permission_id = p.id AND mhp.model_id = $1
                       AND mhp.model_type = $2 AND mhp.tenant_id IS NOT DISTINCT FROM $3::bigint
                 )
                 OR EXISTS (
                     SELECT 1 FROM ${ROLE_PERMISSIONS} AS rhp
                     JOIN ${ROLE_PIVOT} AS mhr ON mhr.role_id = rhp.role_id
                     WHERE rhp.permission_id = p.id AND mhr.model_id = $1
                       AND mhr.model_type = $2 AND mhr.tenant_id IS NOT DISTINCT FROM $3::bigint
                 )
             )`,
            [userId, modelType, tenantId, guard],
        )) as Array<{ name: string }>;
        return rows.map((row) => row.name);
    }
}
