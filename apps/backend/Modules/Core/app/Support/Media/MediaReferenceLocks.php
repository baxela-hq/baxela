<?php

namespace Modules\Core\Support\Media;

use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;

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
}
