<?php

namespace Modules\Media\Schemas\MediaDeletionIntent;

enum MediaDeletionIntentStatusEnum: string
{
    case PENDING = 'pending';

    case EXECUTING = 'executing';

    case DONE = 'done';

    case CANCELLED = 'cancelled';

    /** @return list<string> */
    public static function values(): array
    {
        return array_map(static fn (self $case): string => $case->value, self::cases());
    }
}
