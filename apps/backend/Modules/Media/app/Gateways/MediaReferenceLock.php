<?php

namespace Modules\Media\Gateways;

use Illuminate\Support\Facades\DB;
use Modules\Core\Contracts\Gateways\Media\DTOs\MediaDto;
use Modules\Core\Contracts\Gateways\Media\MediaReferenceLockInterface;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Media\MediaDiskEnum;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationStatusEnum;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;
use RuntimeException;

/**
 * The cross-module adapter for §6.4's generation-first lock ordering:
 * Catalog/Content change image-reference rows through this helper and
 * receive a Core DTO, so they never import Media schemas. The generation
 * row is locked before the callback touches any reference row.
 */
final class MediaReferenceLock implements MediaReferenceLockInterface
{
    public function __construct(private readonly MediaGenerationRegistry $generations) {}

    public function withGenerationLock(int|string $mediaId, callable $work): mixed
    {
        // TenantScopedTrait supplies the tenant predicate on this read.
        $media = Media::query()->findOrFail((int) $mediaId);
        $dto = self::dtoFor($media);

        if (! MediaObjectKey::isValid($dto->path)) {
            // Staging/legacy rows have no generation record yet.
            return $work($dto);
        }

        return DB::transaction(function () use ($dto, $work): mixed {
            $row = $this->generations->lockForUpdate($dto->path);

            if ($row !== null
                && $row->{MediaObjectGenerationSchema::STATUS} === MediaObjectGenerationStatusEnum::RETIRED->value) {
                throw new RuntimeException('media_generation_retired');
            }

            return $work($dto);
        });
    }

    public function withReferenceRowLock(int|string $mediaId, callable $work): mixed
    {
        return DB::transaction(function () use ($mediaId, $work): mixed {
            // TenantScopedTrait supplies the tenant predicate; the row
            // lock waits out a concurrent deletion of the same row and
            // then finds nothing (plan §3.6, row-backed media).
            $media = Media::query()->lockForUpdate()->findOrFail((int) $mediaId);

            return $work(self::dtoFor($media));
        });
    }

    private static function dtoFor(Media $media): MediaDto
    {
        return MediaDto::fill([
            'id' => (int) $media->getKey(),
            'disk' => $media->{MediaSchema::DISK} instanceof MediaDiskEnum
                ? $media->{MediaSchema::DISK}->value
                : (string) $media->{MediaSchema::DISK},
            'path' => (string) $media->{MediaSchema::PATH},
            'name' => (string) $media->{MediaSchema::NAME},
            'extension' => $media->{MediaSchema::EXTENSION},
            'mime_type' => $media->{MediaSchema::MIME_TYPE}->value,
        ]);
    }
}
