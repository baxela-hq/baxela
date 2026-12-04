<?php

namespace Modules\Media\Schemas\MediaObjectLock;

use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;
use Modules\Media\Schemas\Module;

/**
 * The per-object lease row (multi-tenancy §4.4/§6.4): one row per exact
 * physical key a store may publish. Owner token + fencing generation +
 * DB-clock expiry implement the same protocol as core_transfer_locks.
 */
class MediaObjectLockSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'object_locks';

    public const string OBJECT_KEY = 'object_key';

    public const string OWNER_TOKEN = 'owner_token';

    public const string GENERATION = 'generation';

    public const string HEARTBEAT_AT = 'heartbeat_at';

    public const string EXPIRES_AT = 'expires_at';
}
