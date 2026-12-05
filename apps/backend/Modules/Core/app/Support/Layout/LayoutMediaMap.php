<?php

namespace Modules\Core\Support\Layout;

use Illuminate\Support\Facades\Storage;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;

/**
 * Builds the `{ media_id: { url, variants } }` map of plan §8.1 for a
 * set of referenced media. Missing and retired ids are absent.
 */
final class LayoutMediaMap
{
    /**
     * @param  list<int|string>  $mediaIds
     * @return array<int, array{url: string, variants: array<string, mixed>}>
     */
    public static function build(MediaGatewayInterface $gateway, array $mediaIds): array
    {
        $ids = [];
        foreach ($mediaIds as $id) {
            $int = filter_var($id, FILTER_VALIDATE_INT);
            if ($int !== false && $int > 0) {
                $ids[$int] = true;
            }
        }
        if ($ids === []) {
            return [];
        }

        $kinds = $gateway->mediaLockKinds(array_keys($ids));
        $variants = $gateway->getVariantsByIds(array_keys($kinds));

        $map = [];
        foreach (array_keys($kinds) as $id) {
            $dto = $gateway->findById($id);
            if ($dto === null) {
                continue;
            }
            $map[$id] = [
                'url' => Storage::disk((string) $dto->disk)->url((string) $dto->path),
                'variants' => $variants[$id] ?? [],
            ];
        }

        return $map;
    }
}
