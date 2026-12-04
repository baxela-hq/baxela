<?php

namespace Modules\Catalog\Actions\Search;

use Illuminate\Support\Facades\DB;
use Modules\Catalog\Operations\ResolveSearchTenantOperation;
use Modules\Catalog\Schemas\Product\ProductSchema;
use Modules\Core\Schemas\Shared\TenantColumn;

/**
 * Runs inside CentralOperations::run(): product id → store id, by primary
 * key, reads only. NULL when the product does not exist (tombstoned).
 */
class ResolveSearchTenantAction
{
    /** Runs inside CentralOperations::run(). */
    public function execute(ResolveSearchTenantOperation $operation): ?int
    {
        $tenantId = DB::table(ProductSchema::TABLE)
            ->where(ProductSchema::ID, $operation->productId)
            ->value(TenantColumn::TENANT_ID);

        return $tenantId === null ? null : (int) $tenantId;
    }
}
