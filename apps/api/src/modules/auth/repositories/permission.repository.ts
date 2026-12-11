import { TenantRepository } from '../../../core/db/tenant.repository';
import { AuthPermission, AUTH_PERMISSION_COLUMNS } from '../entities/permission.entity';

export class AuthPermissionRepository extends TenantRepository<AuthPermission> {
    /** Permission::firstOrCreate(name, guard) — the seeded wildcard rows. */
    async firstOrCreateId(name: string, guardName: string): Promise<number> {
        await this.query(
            `INSERT INTO ${AUTH_PERMISSION_COLUMNS.TABLE} (name, guard_name, created_at, updated_at)
             VALUES ($1, $2, now(), now())
             ON CONFLICT (name, guard_name) DO NOTHING`,
            [name, guardName],
        );
        const rows = (await this.query(
            `SELECT id FROM ${AUTH_PERMISSION_COLUMNS.TABLE} WHERE name = $1 AND guard_name = $2`,
            [name, guardName],
        )) as Array<{ id: string }>;
        return Number(rows[0]!.id);
    }

    /** ListPermissionsAction: every permission, name order. */
    async listOrdered(): Promise<Array<{ id: number; name: string }>> {
        const rows = (await this.query(
            `SELECT id, name FROM ${AUTH_PERMISSION_COLUMNS.TABLE} ORDER BY name`,
        )) as Array<{ id: string; name: string }>;
        return rows.map((r) => ({ id: Number(r.id), name: r.name }));
    }

    /** Rule::exists(Permission::class, 'id') parity. */
    async existsById(permissionId: number): Promise<boolean> {
        const rows = (await this.query(
            `SELECT 1 FROM ${AUTH_PERMISSION_COLUMNS.TABLE} WHERE id = $1 LIMIT 1`,
            [permissionId],
        )) as unknown[];
        return rows.length > 0;
    }
}
