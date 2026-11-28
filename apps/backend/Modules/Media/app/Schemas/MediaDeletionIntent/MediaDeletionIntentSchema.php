<?php

namespace Modules\Media\Schemas\MediaDeletionIntent;

use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;
use Modules\Media\Schemas\Module;

/**
 * Durable deletion state machine (multi-tenancy §4.4/§6.4). The partial
 * unique index permits at most one pending/executing intent per exact key;
 * terminal rows stay until the sweep prunes them, while retirement itself
 * lives forever in media_object_generations.
 */
class MediaDeletionIntentSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'deletion_intents';

    public const string OBJECT_KEY = 'object_key';

    /** Storage disk captured at request time so recovery uses the same disk. */
    public const string DISK = 'disk';

    public const string OWNER_TOKEN = 'owner_token';

    public const string GENERATION = 'generation';

    public const string STATUS = 'status';

    public const string ACTIVE_UNIQUE_INDEX = 'media_intents_active_unique';
}
