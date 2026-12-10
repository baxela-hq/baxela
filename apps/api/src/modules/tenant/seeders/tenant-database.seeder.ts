// Port of Modules\Tenant\Database\Seeders\TenantDatabaseSeeder — the
// "single-store by zero config" default: one active tenant + loopback
// verified domains. Owner memberships + default roles are seeded by the Auth
// gateway (Phase K); this seeder omits them until then (documented in J's log).
import { DataSource } from 'typeorm';

const DEFAULT_SLUG = 'default';
const LOOPBACK_DOMAINS: Array<{ domain: string; primary: boolean }> = [
    { domain: 'localhost', primary: true },
    { domain: '127.0.0.1', primary: false },
];

export class TenantDatabaseSeeder {
    constructor(
        private readonly dataSource: DataSource,
        private readonly defaultEmail: string = process.env['MAIL_FROM_ADDRESS'] ?? 'store@localhost',
    ) {}

    async run(): Promise<void> {
        await this.dataSource.query(
            `INSERT INTO tenant_tenants (name, slug, email, status, created_at, updated_at)
             SELECT 'Default Store', $1::varchar, $2::varchar, 'active', now(), now()
             WHERE NOT EXISTS (SELECT 1 FROM tenant_tenants WHERE slug = $1::varchar)`,
            [DEFAULT_SLUG, this.defaultEmail],
        );

        const rows = await this.dataSource.query<Array<{ id: string }>>(
            `SELECT id FROM tenant_tenants WHERE slug = $1::varchar`,
            [DEFAULT_SLUG],
        );
        const tenantId = Number(rows[0]?.id);

        for (const { domain, primary } of LOOPBACK_DOMAINS) {
            await this.dataSource.query(
                `INSERT INTO tenant_domains (tenant_id, domain, status, is_primary, verified_at, created_at, updated_at)
                 SELECT $1::bigint, $2::varchar, 'verified', $3::boolean, now(), now(), now()
                 WHERE NOT EXISTS (SELECT 1 FROM tenant_domains WHERE domain = $2::varchar)`,
                [tenantId, domain, primary],
            );
        }

        // The platform super-admins are the default store's owners (Laravel's
        // TenantDatabaseSeeder grants this through the Auth gateway; the
        // DI-free CLI seeder writes its OWN table directly). The owner ROLE
        // and its wildcards are seeded by the Auth seeder. Ownership carries
        // ownership semantics only — platform authority stays the NULL-team
        // super-admin role.
        await this.dataSource.query(
            `INSERT INTO tenant_memberships (tenant_id, user_id, status, is_owner, joined_at, created_at, updated_at)
             SELECT $1::bigint, u.id, 'active', true, now(), now(), now()
             FROM auth_users u
             WHERE NOT EXISTS (
                 SELECT 1 FROM tenant_memberships m WHERE m.tenant_id = $1::bigint AND m.user_id = u.id
             )`,
            [tenantId],
        );
    }
}