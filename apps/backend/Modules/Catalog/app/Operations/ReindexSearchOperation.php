<?php

namespace Modules\Catalog\Operations;

use Modules\Core\Support\Tenancy\CentralOperation;

/**
 * The full search-generation rebuild (multi-tenancy §6.7.2 central): a
 * platform event — per-store scan fan-out and per-product journal replay
 * read across stores inside the registered operation, while the cutover
 * writes only installation-level coordination rows.
 */
final class ReindexSearchOperation implements CentralOperation
{
    public function id(): string
    {
        return 'catalog.search.reindex';
    }
}
