<?php

namespace Modules\Media\Operations;

use Modules\Core\Support\Tenancy\CentralOperation;

/**
 * Stage 1 of `media:outbox:sweep` (multi-tenancy §6.7.2): read-only
 * cross-store discovery of maintenance hints (staging references, expired
 * leases, deletion intents, retired generations). Only `(tenant_id, record
 * id, kind)` tuples leave central mode.
 */
final class DiscoverMediaMaintenanceOperation implements CentralOperation
{
    public function __construct(
        public readonly int $limit = 200,
        public readonly int $graceHours = 24,
    ) {}

    public function id(): string
    {
        return 'media.maintenance.discover';
    }
}
