<?php

namespace Modules\Tenant\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Tenant\Models\Tenant;
use Modules\Tenant\Models\TenantDomain;
use Modules\Tenant\Schemas\Tenant\TenantSchema;
use Modules\Tenant\Schemas\TenantDomain\TenantDomainSchema;

/**
 * A second and third local storefront for multi-tenancy phase 6 acceptance
 * (docs/plans/multi-tenancy-phase6-handoff.md, Batch 4): two verified local
 * hosts mapped to different stores, so the compose stack can render
 * `a.localhost` and `b.localhost` as independent storefronts.
 *
 * Development/demo only — never invoked by the application or the default
 * `db:seed` path. Run explicitly:
 *
 *   php artisan db:seed --class="Modules\Tenant\Database\Seeders\StorefrontHostsSeeder"
 *
 * Idempotent: re-running seeds missing stores/domains and leaves existing
 * rows (and any admin edits) untouched.
 */
class StorefrontHostsSeeder extends Seeder
{
    /**
     * @var list<array{slug: string, name: string, domain: string}>
     */
    private const array STORES = [
        ['slug' => 'store-a', 'name' => 'Store A', 'domain' => 'a.localhost'],
        ['slug' => 'store-b', 'name' => 'Store B', 'domain' => 'b.localhost'],
    ];

    public function run(): void
    {
        foreach (self::STORES as $store) {
            $tenant = Tenant::query()->firstOrCreate(
                [TenantSchema::SLUG => $store['slug']],
                [
                    TenantSchema::NAME => $store['name'],
                    TenantSchema::EMAIL => $store['slug'].'@example.test',
                    TenantSchema::STATUS => TenantSchema::STATUS_ACTIVE,
                ],
            );

            TenantDomain::query()->firstOrCreate(
                [TenantDomainSchema::DOMAIN => $store['domain']],
                [
                    TenantDomainSchema::TENANT_ID => $tenant->getKey(),
                    TenantDomainSchema::STATUS => TenantDomainSchema::STATUS_VERIFIED,
                    TenantDomainSchema::IS_PRIMARY => true,
                    TenantDomainSchema::VERIFIED_AT => now(),
                ],
            );
        }
    }
}
