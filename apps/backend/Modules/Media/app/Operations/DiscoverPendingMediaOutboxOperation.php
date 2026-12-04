<?php

namespace Modules\Media\Operations;

use Modules\Core\Support\Tenancy\CentralOperation;

/**
 * Stage 1 of `media:outbox:process` (multi-tenancy §6.7.2): read-only
 * cross-store discovery of due publication entries. It returns work-item
 * tuples only; every publication write happens under the entry's tenant.
 */
final class DiscoverPendingMediaOutboxOperation implements CentralOperation
{
    public function __construct(public readonly int $limit = 50) {}

    public function id(): string
    {
        return 'media.outbox.discover-pending';
    }
}
