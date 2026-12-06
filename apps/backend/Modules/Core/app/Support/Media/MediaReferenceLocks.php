<?php

namespace Modules\Core\Support\Media;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Modules\Core\Contracts\Gateways\Media\DTOs\MediaDto;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Exceptions\BaseException;
use RuntimeException;

/**
 * Orders generation locks by media id so a reference-set change touching
 * more than one generation can never deadlock with the reverse change.
 * Callers use only the Core gateway contract — never Media's internals
 * (multi-tenancy §6.4, row 123).
 */
final class MediaReferenceLocks
{
    /**
     * @param  list<int|string|null>  $mediaIds
     *
     * @template T
     *
     * @param  callable(): T  $work
     * @return T
     */
    public static function forIds(MediaGatewayInterface $gateway, array $mediaIds, callable $work): mixed
    {
        $ids = array_values(array_unique(array_filter(
            $mediaIds,
            static fn (int|string|null $id): bool => $id !== null && $id !== '',
        )));

        if ($ids === []) {
            return $work();
        }

        $ids = array_map('intval', $ids);
        sort($ids);

        $wrapped = $work;
        foreach (array_reverse($ids) as $id) {
            $inner = $wrapped;
            $wrapped = static fn (): mixed => $gateway->withGenerationLock($id, $inner);
        }

        return $wrapped();
    }

    /**
     * The reference-change rule (plan §3.6): introduced media must be
     * active (422 `builder.layout.media_missing` otherwise); every
     * active medium in old ∪ new is locked — generation rows ascending
     * first, then media rows ascending — in one call per operation.
     *
     * @param  list<int|string|null>  $oldIds
     * @param  list<int|string|null>  $newIds
     *
     * @template T
     *
     * @param  callable(): T  $work
     * @return T
     */
    public static function forReferenceChange(
        MediaGatewayInterface $gateway,
        array $oldIds,
        array $newIds,
        callable $work,
    ): mixed {
        $normalize = static function (array $ids): array {
            $out = [];
            foreach ($ids as $id) {
                if ($id === null || $id === '') {
                    continue;
                }
                $out[(int) $id] = true;
            }

            return array_keys($out);
        };

        $old = $normalize($oldIds);
        $new = $normalize($newIds);
        $introduced = array_diff($new, $old);
        $union = array_values(array_unique(array_merge($old, $new)));

        $kinds = $gateway->mediaLockKinds($union);

        foreach ($introduced as $id) {
            if (! isset($kinds[$id])) {
                throw new BaseException('builder.layout.media_missing', 422);
            }
        }

        $generationIds = [];
        $rowIds = [];
        foreach ($kinds as $id => $kind) {
            if ($kind === 'generation') {
                $generationIds[] = $id;
            } else {
                $rowIds[] = $id;
            }
        }
        sort($generationIds);
        sort($rowIds);

        $wrapped = static function () use ($gateway, $rowIds, $work): mixed {
            $inner = $work;
            foreach (array_reverse($rowIds) as $id) {
                $next = $inner;
                $inner = static fn (): mixed => $gateway->withReferenceRowLock(
                    $id,
                    static fn (MediaDto $dto): mixed => $next()
                );
            }

            return $inner();
        };

        try {
            return self::forIds($gateway, $generationIds, $wrapped);
        } catch (ModelNotFoundException) {
            throw new BaseException('builder.layout.media_missing', 422);
        } catch (RuntimeException $e) {
            if ($e->getMessage() === 'media_generation_retired') {
                throw new BaseException('builder.layout.media_missing', 422);
            }
            throw $e;
        }
    }
}
