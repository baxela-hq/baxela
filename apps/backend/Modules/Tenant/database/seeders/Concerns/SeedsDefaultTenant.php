<?php

namespace Modules\Tenant\Database\Seeders\Concerns;

use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Tenant\Database\Seeders\TenantDatabaseSeeder;
use Modules\Tenant\Models\Tenant;
use Modules\Tenant\Schemas\Tenant\TenantSchema;

/**
 * For module data seeders that write store-owned tables. Seeders execute
 * in MODE_INACTIVE and the fail-closed tenant scope throws on any
 * store-owned read or write there, so each data seeder wraps its body in
 * the default store's context (multi-tenancy §4.1: the default tenant is
 * the zero-config store a fresh install ships with). Seed
 * TenantDatabaseSeeder first — the trait refuses to guess a store.
 */
trait SeedsDefaultTenant
{
    protected function inDefaultTenant(callable $body): mixed
    {
        // firstOrCreate: a bare data seeder may run before
        // TenantDatabaseSeeder (tests seed single modules); the default
        // row it creates is the same one that seeder completes.
        $tenant = Tenant::query()->firstOrCreate(
            [TenantSchema::SLUG => TenantDatabaseSeeder::DEFAULT_SLUG],
            [
                TenantSchema::NAME => 'Default Store',
                TenantSchema::STATUS => TenantSchema::STATUS_ACTIVE,
            ],
        );

        return app(TenantContext::class)->runForTenant((int) $tenant->getKey(), $body);
    }
}
