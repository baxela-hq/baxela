<?php

namespace Modules\Catalog\Search;

use Modules\Catalog\Operations\ResolveSearchTenantOperation;
use Modules\Core\Support\Tenancy\CentralOperations;
use Modules\Core\Support\Tenancy\TenantContext;

/**
 * Tenant resolution for the search writers (multi-tenancy §6.8): the
 * queue path inherits the payload's context — the scoped product read
 * validates ownership anyway — while the console path (reindex,
 * reconcile) resolves the product's store through the registered central
 * lookup by primary key, then reads under runForTenant. A tombstoned
 * product resolves to null: the caller submits the deletion, which needs
 * no tenant (product_id is installation-wide).
 */
final class ResolvesSearchTenant
{
    private function __construct() {}

    /**
     * The store whose context the product's snapshot must be built under,
     * or null when the product no longer exists. Outside MODE_TENANT the
     * resolution goes through the registered central lookup (reads only).
     */
    public static function tenantFor(int $productId): ?int
    {
        $context = app(TenantContext::class);

        if ($context->mode() === TenantContext::MODE_TENANT) {
            return $context->tenantId();
        }

        /** @var int|null $tenantId */
        $tenantId = app(CentralOperations::class)
            ->run(new ResolveSearchTenantOperation($productId), static::class.': writer bootstrap');

        return $tenantId;
    }
}
