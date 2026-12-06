<?php

namespace Modules\Core\Contracts\Gateways\Media;

use Modules\Core\Contracts\Gateways\Media\DTOs\CreateMediaInput;
use Modules\Core\Contracts\Gateways\Media\DTOs\CreateMediaOutput;
use Modules\Core\Contracts\Gateways\Media\DTOs\MediaDto;

interface MediaGatewayInterface extends MediaReferenceLockInterface
{
    public function create(CreateMediaInput $input): ?CreateMediaOutput;

    public function delete(string $id): bool;

    /**
     * Resolve a media record by id. Returns its storage coordinates
     * (disk, path) plus name, extension and mime type, or null when
     * no media exists for the given id.
     */
    public function findById(int|string $id): ?MediaDto;

    /**
     * Register a file already on the local filesystem in the media
     * library, publishing it to the given path on the public disk.
     * Idempotent — keyed by the target path, so repeated runs keep the
     * media id stable while refreshing the stored file and its metadata.
     * The media row is filed under the given folder id when provided.
     * Returns the media record (id + public url) or null when it could
     * not be registered. $actorId is the user who owns the row: callers
     * pass it explicitly for unattended seeding, or leave it null for the
     * gateway to take the authenticated user (multi-tenancy §6.4, K6).
     * There is no implicit user 1.
     */
    public function upsertLocal(string $sourcePath, string $targetPath, ?int $folderId = null, ?int $actorId = null): ?CreateMediaOutput;

    /**
     * Resolve a slash-separated folder path (e.g. 'Catalog/Product')
     * against the folder tree, segment by segment from the root. Returns
     * the id of the last segment, or null when any segment is missing.
     */
    public function getFolderIdByPath(string $path): ?int;

    /**
     * Batch-resolve the completed image variants (gap-C3) for the given
     * media ids: `[media_id => [preset => ['url' => …, 'width' => …,
     * 'height' => …]]]`. Only completed entries appear; media without
     * variants (or unknown ids) resolve to an empty map. Media ids that
     * reference no media row are omitted.
     *
     * @param  list<int|string>  $mediaIds
     * @return array<int, array<string, array{url: string, width: int, height: int}>>
     */
    public function getVariantsByIds(array $mediaIds): array;

    /**
     * Which lock protects each active medium (plan §3.6): generation
     * rows for generation-backed media, the media row itself for
     * row-backed (staging/legacy) media. Takes no lock; an id that is
     * missing or retired in the current store is absent.
     *
     * @param  list<int|string>  $mediaIds
     * @return array<int, 'generation'|'row'>
     */
    public function mediaLockKinds(array $mediaIds): array;
}
