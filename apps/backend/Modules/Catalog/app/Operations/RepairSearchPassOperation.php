<?php

namespace Modules\Catalog\Operations;

use Modules\Core\Support\Tenancy\CentralOperation;

/**
 * One drift-repair pass (multi-tenancy §6.7.2 central): the discovery
 * reads the journal cursors across stores; every repair executes under
 * the product's own store via the writer's per-product bootstrap.
 */

final class RepairSearchPassOperation implements CentralOperation
{
    /** @param  list<int>  $productIds */
    public function __construct(public readonly array $productIds) {}

    public function id(): string
    {
        return 'catalog.search.repair-pass';
    }
}
