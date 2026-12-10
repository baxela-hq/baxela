// Port of Modules\Auth\Database\Seeders\{AuthDatabaseSeeder,
// AccessDatabaseSeeder}. Runs DI-free against the CLI DataSource, so the
// gateway logic is expressed as raw SQL — but touches ONLY auth tables (the
// tenant_memberships owner rows are the Tenant seeder's job). Idempotent.
//
// ORACLE FACT (multi-tenancy §5): the platform super-admin pivot carries the
// DEFAULT TENANT id (model_has_roles.tenant_id is NOT NULL) — never NULL. The
// role row keeps tenant_id NULL (that is what the bypass reads).
import { DataSource } from 'typeorm';
import { hashPassword, randomPassword } from '../support/passwords';
import { TENANT_OWNER_WILDCARDS } from '../gateways/access.gateway.impl';

const STAFF_EMAILS = ['info@baxela.com', 'admin@baxela.com'];
const MORPH = 'Modules\\Auth\\Models\\User';

export class AuthDatabaseSeeder {
    constructor(private readonly dataSource: DataSource) {}

    async run(): Promise<void> {
        const password = process.env['ADMIN_USER_PASSWORD'] ?? randomPassword(24);
        const hash = hashPassword(password);

        for (const email of STAFF_EMAILS) {
            await this.dataSource.query(
                `INSERT INTO auth_users (email, password, email_verified_at, is_active, created_at, updated_at)
                 SELECT $1::varchar, $2::varchar, now(), true, now(), now()
                 WHERE NOT EXISTS (SELECT 1 FROM auth_users WHERE email = $1::varchar)`,
                [email, hash],
            );
        }

        const tenantId = await this.defaultTenantId();

        // Platform super-admin role (tenant_id NULL) — seeder-written only.
        await this.dataSource.query(
            `INSERT INTO auth_roles (tenant_id, name, guard_name, created_at, updated_at)
             VALUES (NULL, 'super-admin', 'web', now(), now())
             ON CONFLICT (name, guard_name) WHERE tenant_id IS NULL DO NOTHING`,
        );
        await this.dataSource.query(
            `INSERT INTO auth_model_has_roles (role_id, model_type, model_id, tenant_id)
             SELECT r.id, $1::varchar, u.id, $2::bigint
             FROM auth_roles r, auth_users u
             WHERE r.name = 'super-admin' AND r.tenant_id IS NULL AND r.guard_name = 'web'
             ON CONFLICT DO NOTHING`,
            [MORPH, tenantId],
        );

        // Default-tenant owner role + the 22 per-module admin wildcards
        // (AccessGateway::seedTenantRoles), assigned to every staff account.
        for (const name of TENANT_OWNER_WILDCARDS) {
            await this.dataSource.query(
                `INSERT INTO auth_permissions (name, guard_name, created_at, updated_at)
                 VALUES ($1::varchar, 'web', now(), now())
                 ON CONFLICT (name, guard_name) DO NOTHING`,
                [name],
            );
        }
        await this.dataSource.query(
            `INSERT INTO auth_roles (tenant_id, name, guard_name, created_at, updated_at)
             VALUES ($1::bigint, 'owner', 'web', now(), now())
             ON CONFLICT (tenant_id, name, guard_name) DO NOTHING`,
            [tenantId],
        );
        await this.dataSource.query(
            `INSERT INTO auth_role_has_permissions (permission_id, role_id)
             SELECT p.id, r.id FROM auth_permissions p, auth_roles r
             WHERE p.guard_name = 'web' AND p.name = ANY($1::varchar[])
               AND r.name = 'owner' AND r.tenant_id = $2::bigint
             ON CONFLICT DO NOTHING`,
            [[...TENANT_OWNER_WILDCARDS], tenantId],
        );
        await this.dataSource.query(
            `INSERT INTO auth_model_has_roles (role_id, model_type, model_id, tenant_id)
             SELECT r.id, $1::varchar, u.id, $2::bigint
             FROM auth_roles r, auth_users u
             WHERE r.name = 'owner' AND r.tenant_id = $2::bigint AND r.guard_name = 'web'
             ON CONFLICT DO NOTHING`,
            [MORPH, tenantId],
        );
    }

    /** The default tenant id (row if present, else the built-in id 1). */
    private async defaultTenantId(): Promise<number> {
        const rows = (await this.dataSource.query(
            `SELECT id FROM tenant_tenants WHERE slug = 'default' ORDER BY id LIMIT 1`,
        )) as Array<{ id: string }>;
        return rows.length > 0 ? Number(rows[0]!.id) : 1;
    }
}
