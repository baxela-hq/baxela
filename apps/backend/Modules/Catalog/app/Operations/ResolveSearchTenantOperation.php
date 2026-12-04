<?php

namespace Modules\Catalog\Operations;

use Modules\Core\Support\Tenancy\CentralOperation;

/**
 * The search writers' narrow central lookup (multi-tenancy §6.8, the
 * §6.2 bootstrap pattern): resolves ONE product's store by primary key —
 * a read only. Console-side writers (reindex, reconcile) resolve the
 * tenant this way before their scoped product reads; the queue path
 * inherits the payload's context instead.
 */
final class ResolveSearchTenantOperation implements CentralOperation
{
    public function __construct(public readonly int $productId) {}

    public function id(): string
    {
        return 'catalog.search.tenant-resolve';
    }
}
