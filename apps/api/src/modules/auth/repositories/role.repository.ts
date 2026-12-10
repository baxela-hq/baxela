import { TenantRepository } from '../../../core/db/tenant.repository';
import { AuthRole, AUTH_ROLE_COLUMNS } from '../entities/role.entity';
import { ROLES } from '../module';

export class AuthRoleRepository extends TenantRepository<AuthRole> {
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
