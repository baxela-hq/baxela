<?php

namespace Modules\Order\Console\Commands;

use Modules\Core\Contracts\Gateways\Tenant\TenantGatewayInterface;
use Modules\Core\Support\Tenancy\TenantContext;

/**
 * Tenant fan-out for scheduled Order sweeps (multi-tenancy §6.9, §6.7.2):
 * the scheduled command iterates the active stores and runs its body
 * under each store's context — each store's timezone and rows decide
 * what "expired" or "stale" means. SQLite takes no row locks; the
 * context stack makes the per-store isolation hold on both engines.
 */
trait RunsPerTenant
{
    /**
     * @template T
     *
     * @param  callable(): T  $body
     * @return list<T>
     */
    protected function perTenant(callable $body): array
    {
        $context = app(TenantContext::class);
        $tenants = app(TenantGatewayInterface::class);

        $ids = $tenants->allIds();

        // Outside production the built-in default store serves fallback
        // hosts without a real row (§3.1) — the sweeps must cover it too,
        // exactly like identification does (defaultTenant()).
        if ($ids === [] && app()->environment() !== 'production') {
            $default = $tenants->defaultTenant();

            $ids = $default === null ? [] : [$default->id];
        }

        $results = [];

        foreach ($ids as $tenantId) {
            $results[] = $context->runForTenant($tenantId, $body);
        }

        return $results;
    }
}
