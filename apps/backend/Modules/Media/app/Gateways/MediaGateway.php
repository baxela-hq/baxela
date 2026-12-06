<?php

namespace Modules\Media\Gateways;

use Exception;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Modules\Core\Contracts\Gateways\Media\DTOs\CreateMediaInput;
use Modules\Core\Contracts\Gateways\Media\DTOs\CreateMediaOutput;
use Modules\Core\Contracts\Gateways\Media\DTOs\MediaDto;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Tenancy\TenantQueryScope;
use Modules\Core\Support\Tenancy\TenantWriteStamp;
use Modules\Media\Actions\Admin\Media\CreateMediaAction;
use Modules\Media\Actions\Admin\Media\DeleteMediaAction;
use Modules\Media\DTOs\Admin\CreateMediaInput as CreateMediaInputDto;
use Modules\Media\Models\Folder;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Folder\FolderSchema;
use Modules\Media\Schemas\Media\MediaDiskEnum;
use Modules\Media\Schemas\Media\MediaMimeTypeEnum;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationStatusEnum;
use Modules\Media\Schemas\MediaOutbox\MediaOutboxSchema;
use Modules\Media\Support\MediaDeletionCoordinator;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;
use Modules\Media\Support\MediaObjectLease;
use RuntimeException;

class MediaGateway implements MediaGatewayInterface
{
    public function __construct(
        private readonly MediaReferenceLock $referenceLock,
        private readonly MediaGenerationRegistry $generations,
        private readonly MediaDeletionCoordinator $deletions,
        private readonly MediaObjectLease $leases,
    ) {}

    /**
     * @throws Exception
     */
    public function create(CreateMediaInput $input): CreateMediaOutput
    {
        $action = app(CreateMediaAction::class);
        $dto = CreateMediaInputDto::fill($input->toArray());

        $result = $action->handle($dto)->refresh();
        $disk = $result->{MediaSchema::DISK} instanceof MediaDiskEnum
            ? $result->{MediaSchema::DISK}->value
            : (string) $result->{MediaSchema::DISK};
        $key = (string) $result->{MediaSchema::PATH};

        // The action publishes synchronously when it can; a deferred
        // publication still has a durable provisional key on its outbox
        // row. Either way callers receive a relative generation key, not
        // a host-bound URL, plus the rendered URL for backward compatibility.
        if (! MediaObjectKey::isValid($key)) {
            $finalKey = TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)
                ->where(MediaOutboxSchema::MEDIA_ID, $result->getKey()))
                ->value(MediaOutboxSchema::FINAL_KEY);
            $key = is_string($finalKey) && MediaObjectKey::isValid($finalKey) ? $finalKey : $key;
        }

        return CreateMediaOutput::fill([
            'id' => (string) $result->getKey(),
            'url' => Storage::disk($disk)->url($key),
            'path' => $key,
            'filename' => (string) $result->{MediaSchema::FILENAME},
            'size' => (int) $result->{MediaSchema::SIZE},
        ]);
    }

    /**
     * @throws Exception
     */
    public function delete(string $id): bool
    {
        $action = app(DeleteMediaAction::class);

        return $action->handle($id);
    }

    public function findById(int|string $id): ?MediaDto
    {
        $media = Media::query()->find($id);

        if (! $media) {
            return null;
        }

        // The disk column casts to the Media module's enum; the Core-side
        // DTO speaks plain storage names only.
        return MediaDto::fill([
            'id' => (int) $media->getKey(),
            'disk' => $media->{MediaSchema::DISK}->value,
            'path' => $media->{MediaSchema::PATH},
            'name' => $media->{MediaSchema::NAME},
            'extension' => $media->{MediaSchema::EXTENSION},
            'mime_type' => $media->{MediaSchema::MIME_TYPE}->value,
        ]);
    }

    public function withGenerationLock(int|string $mediaId, callable $work): mixed
    {
        return $this->referenceLock->withGenerationLock($mediaId, $work);
    }

    public function withReferenceRowLock(int|string $mediaId, callable $work): mixed
    {
        return $this->referenceLock->withReferenceRowLock($mediaId, $work);
    }

    public function mediaLockKinds(array $mediaIds): array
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

        /** @var Collection<int, Media> $media */
        $media = Media::query()
            ->whereIn((new Media)->getKeyName(), array_keys($ids))
            ->get();

        if ($media->isEmpty()) {
            return [];
        }

        $paths = $media->map(fn (Media $row): string => (string) $row->{MediaSchema::PATH})->all();

        /** @var array<string, string> $statusByKey */
        $statusByKey = TenantQueryScope::apply(DB::table(MediaObjectGenerationSchema::TABLE)
            ->whereIn(MediaObjectGenerationSchema::OBJECT_KEY, $paths))
            ->pluck(MediaObjectGenerationSchema::STATUS, MediaObjectGenerationSchema::OBJECT_KEY)
            ->all();

        $kinds = [];
        foreach ($media as $row) {
            $path = (string) $row->{MediaSchema::PATH};
            $status = $statusByKey[$path] ?? null;
            if ($status === MediaObjectGenerationStatusEnum::RETIRED->value) {
                continue;
            }
            $kinds[(int) $row->getKey()] = $status !== null && MediaObjectKey::isValid($path)
                ? 'generation'
                : 'row';
        }

        return $kinds;
    }

    /**
     * Seeders register an already-present local file under a logical target
     * path. The file is published as an immutable per-store generation key
     * (§6.4) and the row keeps its target path in metadata so re-seeds are
     * idempotent. K6 owns the row: the actor is the authenticated caller or
     * an explicit id passed by an unattended seeder; there is no user 1 default.
     */
    public function upsertLocal(string $sourcePath, string $targetPath, ?int $folderId = null, ?int $actorId = null): ?CreateMediaOutput
    {
        $actorId ??= Auth::id() === null ? null : (int) Auth::id();

        if ($actorId === null) {
            throw new RuntimeException('upsertLocal requires an authenticated or explicit actor id.');
        }

        $disk = MediaDiskEnum::PUBLIC->value;
        $contents = file_get_contents($sourcePath);

        if ($contents === false) {
            return null;
        }

        $filename = basename($targetPath);
        $hash = hash('sha256', $contents);
        $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION) ?: 'bin');
        $tenantId = TenantWriteStamp::tenantIdForWrite();

        /** @var Media|null $existing */
        $existing = Media::query()->get()->first(
            static fn (Media $media): bool => ($media->{MediaSchema::METADATA}['source_path'] ?? null) === $targetPath,
        );

        $reusable = $this->generations->findReusable($hash);

        if (
            $existing !== null
            && MediaObjectKey::isValid((string) $existing->{MediaSchema::PATH}, $tenantId)
            && ! $this->generations->isRetired((string) $existing->{MediaSchema::PATH})
        ) {
            $key = (string) $existing->{MediaSchema::PATH};
        } else {
            $key = $reusable ?? MediaObjectKey::build($tenantId, $hash, $extension);
        }

        foreach (array_filter([$reusable, $key], static fn (?string $value): bool => $value !== null) as $publishKey) {
            if (! $this->deletions->resolveActiveIntentBeforePublication($publishKey)) {
                return null;
            }
        }

        if (! Storage::disk($disk)->exists($key)) {
            Storage::disk($disk)->put($key, $contents);
        }

        $hold = $this->leases->acquire($key);

        try {
            DB::transaction(function () use ($key, $existing, $disk, $folderId, $filename, $extension, $contents, $sourcePath, $targetPath, $tenantId, $actorId): void {
                $generation = $this->generations->lockForUpdate($key);

                if ($generation !== null
                    && $generation->{MediaObjectGenerationSchema::STATUS} === 'retired') {
                    throw new RuntimeException('media_generation_retired');
                }

                if ($generation === null) {
                    $this->generations->insertEligible($key);
                }

                $attributes = [
                    MediaSchema::USER_ID => $actorId,
                    MediaSchema::FOLDER_ID => $folderId,
                    MediaSchema::DISK => $disk,
                    MediaSchema::PATH => $key,
                    MediaSchema::NAME => pathinfo($filename, PATHINFO_FILENAME),
                    MediaSchema::FILENAME => $filename,
                    MediaSchema::EXTENSION => $extension,
                    MediaSchema::MIME_TYPE => MediaMimeTypeEnum::tryFrom(mime_content_type($sourcePath) ?: '')?->value,
                    MediaSchema::SIZE => strlen($contents),
                    MediaSchema::METADATA => [
                        'source_path' => $targetPath,
                        'tenant_id' => $tenantId,
                    ],
                ];

                if ($existing !== null) {
                    $this->referenceLock->withGenerationLock((int) $existing->getKey(), fn (): mixed => tap($existing)->update($attributes));

                    return;
                }

                // The Eloquent update path casts metadata through the model;
                // this raw insert must supply the stored JSON string itself.
                $insert = $attributes;
                $insert[MediaSchema::METADATA] = (string) json_encode(
                    $insert[MediaSchema::METADATA],
                    JSON_THROW_ON_ERROR,
                );
                DB::table(MediaSchema::TABLE)->insert(array_merge(
                    [TenantColumn::TENANT_ID => $tenantId],
                    $insert,
                ));
            });
        } finally {
            $this->leases->expireBestEffort($hold);
        }

        $media = $existing !== null
            ? $existing->fresh()
            : Media::query()->where(MediaSchema::PATH, $key)->first();

        if ($media === null) {
            return null;
        }

        return CreateMediaOutput::fill([
            'id' => (string) $media->getKey(),
            'url' => Storage::disk($disk)->url($key),
            'path' => $key,
            'filename' => $filename,
            'size' => strlen($contents),
        ]);
    }

    public function getFolderIdByPath(string $path): ?int
    {
        $folderId = null;

        $segments = array_filter(explode('/', trim($path)), fn (string $s): bool => $s !== '');
        foreach ($segments as $segment) {
            $folder = Folder::query()
                ->where(FolderSchema::NAME, $segment)
                ->when($folderId === null,
                    fn ($q) => $q->whereNull(FolderSchema::PARENT_ID),
                    fn ($q) => $q->where(FolderSchema::PARENT_ID, $folderId),
                )->first();

            if (! $folder) {
                return null;
            }

            $folderId = $folder->getKey();
        }

        return $folderId;
    }

    public function getVariantsByIds(array $mediaIds): array
    {
        if ($mediaIds === []) {
            return [];
        }

        $resolved = [];

        Media::query()
            ->whereIn((new Media)->getKeyName(), $mediaIds)
            ->get()
            ->each(function (Media $media) use (&$resolved): void {
                $disk = Storage::disk($media->{MediaSchema::DISK});
                $variants = [];

                foreach ((array) ($media->{MediaSchema::METADATA}['variants'] ?? []) as $name => $variant) {
                    if (($variant['status'] ?? null) !== 'completed' || empty($variant['path'])) {
                        continue;
                    }

                    $variants[$name] = [
                        'url' => $disk->url((string) $variant['path']),
                        'width' => (int) ($variant['width'] ?? 0),
                        'height' => (int) ($variant['height'] ?? 0),
                    ];
                }

                if ($variants !== []) {
                    $resolved[(int) $media->getKey()] = $variants;
                }
            });

        return $resolved;
    }
}
