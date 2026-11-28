<?php

namespace Modules\Media\Schemas\MediaObjectGeneration;

use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;
use Modules\Media\Schemas\Module;

/**
 * Durable retirement record (multi-tenancy §4.4/§6.4): one row per exact
 * physical key a store has ever published. Reuse eligibility reads this
 * record; retirement is one-way and outlives intent pruning.
 */
class MediaObjectGenerationSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'object_generations';

    public const string OBJECT_KEY = 'object_key';

    public const string STATUS = 'status';

    public const string UNIQUE_INDEX = 'media_generations_tenant_key_unique';

    public const string STATUS_INDEX = 'media_generations_tenant_status_key_idx';

    public const string NO_UNRETIRE_TRIGGER = 'media_generations_no_unretire';
}
