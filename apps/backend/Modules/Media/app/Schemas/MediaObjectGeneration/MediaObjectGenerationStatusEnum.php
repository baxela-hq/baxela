<?php

namespace Modules\Media\Schemas\MediaObjectGeneration;

enum MediaObjectGenerationStatusEnum: string
{
    case ELIGIBLE = 'eligible';

    case RETIRED = 'retired';

    /** @return list<string> */
    public static function values(): array
    {
        return array_map(static fn (self $case): string => $case->value, self::cases());
    }
}
