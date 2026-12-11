import { TenantRepository } from '../../../core/db/tenant.repository';
import { AuthRole, AUTH_ROLE_COLUMNS } from '../entities/role.entity';
import { ROLES } from '../module';

export class AuthRoleRepository extends TenantRepository<AuthRole> {
    /** ListRolesAction: the active tenant's roles, id order. */
    async listByTenant(tenantId: number): Promise<Array<{ id: number; name: string; tenantId: number | null }>> {
        const rows = (await this.query(
            `SELECT id, name, tenant_id FROM ${AUTH_ROLE_COLUMNS.TABLE} WHERE tenant_id = $1 ORDER BY id`,
            [tenantId],
        )) as Array<{ id: string; name: string; tenant_id: string | null }>;
        return rows.map((r) => ({ id: Number(r.id), name: r.name, tenantId: r.tenant_id === null ? null : Number(r.tenant_id) }));
    }

    /** findOrFail projection (name + team) or null. */
    async findFullById(roleId: number): Promise<{ id: number; name: string; tenantId: number | null } | null> {
        const rows = (await this.query(
            `SELECT id, name, tenant_id FROM ${AUTH_ROLE_COLUMNS.TABLE} WHERE id = $1`,
            [roleId],
        )) as Array<{ id: string; name: string; tenant_id: string | null }>;
        if (rows.length === 0) return null;
        const r = rows[0]!;
        return { id: Number(r.id), name: r.name, tenantId: r.tenant_id === null ? null : Number(r.tenant_id) };
    }

    /** CreateRoleAction::create (born in the active tenant's team, §5). */
    async insertForTenant(tenantId: number, name: string): Promise<number> {
        const rows = (await this.query(
            `INSERT INTO ${AUTH_ROLE_COLUMNS.TABLE} (tenant_id, name, guard_name, created_at, updated_at)
             VALUES ($1, $2, 'web', now(), now()) RETURNING id`,
            [tenantId, name],
        )) as Array<{ id: string }>;
        return Number(rows[0]!.id);
    }

    /** ScopedUnique parity: name taken within the tenant (ignoring self). */
    async nameTakenInTenant(name: string, tenantId: number, ignoreId: number | null): Promise<boolean> {
        const rows = (await this.query(
            `SELECT 1 FROM ${AUTH_ROLE_COLUMNS.TABLE}
             WHERE tenant_id = $1 AND name = $2 AND ($3::bigint IS NULL OR id <> $3) LIMIT 1`,
            [tenantId, name, ignoreId],
        )) as unknown[];
        return rows.length > 0;
    }

    async rename(roleId: number, name: string): Promise<void> {
        await this.query(`UPDATE ${AUTH_ROLE_COLUMNS.TABLE} SET name = $2, updated_at = now() WHERE id = $1`, [roleId, name]);
    }

    async deleteRow(roleId: number): Promise<void> {
        await this.query(`DELETE FROM ${AUTH_ROLE_COLUMNS.TABLE} WHERE id = $1`, [roleId]);
    }

    /** `$role->users()->exists()` under the active team (in_use guard). */
    async hasAssignedUsers(roleId: number, tenantId: number, modelType: string): Promise<boolean> {
        const rows = (await this.query(
            `SELECT 1 FROM auth_model_has_roles WHERE role_id = $1 AND tenant_id = $2 AND model_type = $3 LIMIT 1`,
            [roleId, tenantId, modelType],
        )) as unknown[];
        return rows.length > 0;
    }

    /** Role::whereIn('id', $ids)->pluck('name') (grant-super-admin check). */
    async namesByIds(roleIds: number[]): Promise<string[]> {
        if (roleIds.length === 0) return [];
        const rows = (await this.query(
            `SELECT name FROM ${AUTH_ROLE_COLUMNS.TABLE} WHERE id = ANY($1::bigint[])`,
            [roleIds.map((id) => String(id))],
        )) as Array<{ name: string }>;
        return rows.map((r) => r.name);
    }

    /** Rule::exists(Role::class, 'id') parity for role_ids.* / permission_ids.*. */
    async existsById(roleId: number): Promise<boolean> {
        const rows = (await this.query(`SELECT 1 FROM ${AUTH_ROLE_COLUMNS.TABLE} WHERE id = $1 LIMIT 1`, [roleId])) as unknown[];
        return rows.length > 0;
    }
    /** Idempotent owner-role creation for a store (AccessGateway::seedTenantRoles). */
    async firstOrCreateOwner(tenantId: number): Promise<number> {
        await this.query(
            `INSERT INTO ${AUTH_ROLE_COLUMNS.TABLE} (tenant_id, name, guard_name, created_at, updated_at)
             VALUES ($1, $2, $3, now(), now())
             ON CONFLICT (tenant_id, name, guard_name) DO NOTHING`,
            [tenantId, ROLES.TENANT_OWNER, 'web'],
        );
        const rows = (await this.query(
            `SELECT id FROM ${AUTH_ROLE_COLUMNS.TABLE}
             WHERE tenant_id = $1 AND name = $2 AND guard_name = $3`,
            [tenantId, ROLES.TENANT_OWNER, 'web'],
        )) as Array<{ id: string }>;
        return Number(rows[0]!.id);
    }

    /** The role's team key (null = platform role). Undefined when the role is absent. */
    async tenantIdOf(roleId: number): Promise<number | null | undefined> {
        const rows = (await this.query(`SELECT tenant_id FROM ${AUTH_ROLE_COLUMNS.TABLE} WHERE id = $1`, [
            roleId,
        ])) as Array<{ tenant_id: string | null }>;
        if (rows.length === 0) return undefined;
        return rows[0]!.tenant_id === null ? null : Number(rows[0]!.tenant_id);
    }

    /** findOrFail($ids) parity — the found roles' (id, tenant_id) pairs. */
    async tenantsByIds(roleIds: number[]): Promise<Array<{ id: number; tenantId: number | null }>> {
        if (roleIds.length === 0) return [];
        const rows = (await this.query(
            `SELECT id, tenant_id FROM ${AUTH_ROLE_COLUMNS.TABLE} WHERE id = ANY($1::bigint[])`,
            [roleIds.map((id) => String(id))],
        )) as Array<{ id: string; tenant_id: string | null }>;
        return rows.map((row) => ({ id: Number(row.id), tenantId: row.tenant_id === null ? null : Number(row.tenant_id) }));
    }
}
