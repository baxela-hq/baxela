import { TenantRepository } from '../../../core/db/tenant.repository';
import { ModelHasRole, MODEL_HAS_ROLE_COLUMNS } from '../entities/model-has-role.entity';
import { AUTH_ROLE_COLUMNS } from '../entities/role.entity';
import { USER_COLUMNS } from '../entities/user.entity';

const PIVOT = MODEL_HAS_ROLE_COLUMNS.TABLE;
const ROLES = AUTH_ROLE_COLUMNS.TABLE;
const USERS = USER_COLUMNS.TABLE;

export class ModelHasRoleRepository extends TenantRepository<ModelHasRole> {
    /** Port of PlatformRoleAssignment::holdsSuperAdmin — team-context-immune. */
    async holdsSuperAdmin(userId: number, modelType: string, guard = 'web'): Promise<boolean> {
        const rows = (await this.query(
            `SELECT 1 FROM ${PIVOT} AS pivot
             JOIN ${ROLES} AS roles ON roles.id = pivot.role_id
             WHERE pivot.model_id = $1 AND pivot.model_type = $2
               AND roles.name = 'super-admin' AND roles.guard_name = $3
               AND roles.tenant_id IS NULL
             LIMIT 1`,
            [userId, modelType, guard],
        )) as unknown[];
        return rows.length > 0;
    }

    /** Port of AccessGateway::adminUserIds (team-agnostic pivot, active users). */
    async activeAdminUserIds(modelType: string): Promise<number[]> {
        const rows = (await this.query(
            `SELECT u.id FROM ${USERS} AS u
             WHERE u.is_active = true AND EXISTS (
                 SELECT 1 FROM ${PIVOT} AS pivot
                 WHERE pivot.model_type = $1 AND pivot.model_id = u.id
             )`,
            [modelType],
        )) as Array<{ id: string }>;
        return rows.map((row) => Number(row.id));
    }

    /** Port of AccessGateway::tenantAdminUserIds (team-scoped, staff guard). */
    async activeTenantRoleUserIds(tenantId: number, modelType: string, guard: string): Promise<number[]> {
        const rows = (await this.query(
            `SELECT u.id FROM ${USERS} AS u
             WHERE u.is_active = true AND EXISTS (
                 SELECT 1 FROM ${PIVOT} AS pivot
                 JOIN ${ROLES} AS roles ON roles.id = pivot.role_id
                 WHERE pivot.model_id = u.id AND pivot.model_type = $1
                   AND pivot.tenant_id = $2 AND roles.guard_name = $3
             )`,
            [modelType, tenantId, guard],
        )) as Array<{ id: string }>;
        return rows.map((row) => Number(row.id));
    }

    /** $user->assignRole($role) — idempotent (spatie checks existing first). */
    async assign(userId: number, tenantId: number, roleId: number, modelType: string): Promise<void> {
        await this.query(
            `INSERT INTO ${PIVOT} (role_id, model_type, model_id, tenant_id)
             VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
            [roleId, modelType, userId, tenantId],
        );
    }

    /** $user->syncRoles($roles) under the owning team — only that team's pivot rows are replaced. */
    async syncRoles(userId: number, tenantId: number, roleIds: number[], modelType: string): Promise<void> {
        await this.query(`DELETE FROM ${PIVOT} WHERE model_id = $1 AND model_type = $2 AND tenant_id = $3`, [
            userId,
            modelType,
            tenantId,
        ]);
        if (roleIds.length === 0) return;
        await this.query(
            `INSERT INTO ${PIVOT} (role_id, model_type, model_id, tenant_id)
             SELECT unnest($1::bigint[]), $2, $3, $4`,
            [roleIds.map((id) => String(id)), modelType, userId, tenantId],
        );
    }

    /** $user->roles under the active team (UserResource/AccountRoleResource pairs). */
    async rolesForUser(userId: number, tenantId: number, modelType: string): Promise<Array<{ id: number; name: string }>> {
        const rows = (await this.query(
            `SELECT r.id, r.name FROM ${ROLES} r
             JOIN ${PIVOT} pivot ON pivot.role_id = r.id
             WHERE pivot.model_id = $1 AND pivot.model_type = $2 AND pivot.tenant_id = $3
             ORDER BY r.id`,
            [userId, modelType, tenantId],
        )) as Array<{ id: string; name: string }>;
        return rows.map((r) => ({ id: Number(r.id), name: r.name }));
    }

    /** $user->hasRole($name) under the active team (AccountResource's super-admin check). */
    async hasRoleInTeam(userId: number, tenantId: number, modelType: string, roleName: string): Promise<boolean> {
        const rows = (await this.query(
            `SELECT 1 FROM ${PIVOT} pivot
             JOIN ${ROLES} r ON r.id = pivot.role_id
             WHERE pivot.model_id = $1 AND pivot.model_type = $2 AND pivot.tenant_id = $3 AND r.name = $4
             LIMIT 1`,
            [userId, modelType, tenantId, roleName],
        )) as unknown[];
        return rows.length > 0;
    }
}
