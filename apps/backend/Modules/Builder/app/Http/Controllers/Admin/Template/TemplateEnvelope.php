<?php

namespace Modules\Builder\Http\Controllers\Admin\Template;

use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use stdClass;

/**
 * Step-6 envelope members for template writes (plan §4.5), validated
 * before the document is decoded.
 */
trait TemplateEnvelope
{
    /** @return array{name: string, status: BuilderTemplateStatusEnum, thumbnailMediaId: int|null, revision: int|null} */
    protected static function membersFrom(stdClass $envelope, bool $isCreate): array
    {
        $name = $envelope->name ?? null;
        if (! is_string($name) || trim($name) === '') {
            throw InvalidLayoutException::single('request.name');
        }

        $status = $envelope->status ?? null;
        $statusEnum = is_string($status) ? BuilderTemplateStatusEnum::tryFrom($status) : null;
        if ($statusEnum === null) {
            throw InvalidLayoutException::single('request.status');
        }

        if (! property_exists($envelope, 'thumbnail_media_id')) {
            throw InvalidLayoutException::single('request.thumbnail_media_id');
        }
        $thumb = $envelope->thumbnail_media_id;
        $thumbInt = self::intOrNull($thumb);
        if ($thumb !== null && ($thumbInt === null || $thumbInt < 1)) {
            throw InvalidLayoutException::single('request.thumbnail_media_id');
        }

        if (! property_exists($envelope, 'revision')) {
            throw InvalidLayoutException::single('request.revision');
        }
        $revisionRaw = $envelope->revision;
        if ($isCreate) {
            if ($revisionRaw !== null) {
                throw InvalidLayoutException::single('request.revision');
            }
            $revision = null;
        } else {
            $revision = self::intOrNull($revisionRaw);
            if ($revision === null || $revision < 0) {
                throw InvalidLayoutException::single('request.revision');
            }
        }

        return [
            'name' => $name,
            'status' => $statusEnum,
            'thumbnailMediaId' => $thumbInt,
            'revision' => $revision,
        ];
    }

    private static function intOrNull(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value;
        }
        if (is_float($value) && is_finite($value) && floor($value) === $value) {
            return (int) $value;
        }

        return null;
    }
}
