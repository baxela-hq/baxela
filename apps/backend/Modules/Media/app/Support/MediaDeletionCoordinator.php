<?php

namespace Modules\Media\Support;

use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Tenancy\TenantQueryScope;
use Modules\Core\Support\Tenancy\TenantWriteStamp;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Media\MediaDiskEnum;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Schemas\MediaDeletionIntent\MediaDeletionIntentSchema;
use Modules\Media\Schemas\MediaDeletionIntent\MediaDeletionIntentStatusEnum;
use Modules\Media\Schemas\MediaOutbox\MediaOutboxSchema;
use RuntimeException;
use Throwable;

/**
 * Durable deletion protocol (multi-tenancy §6.4, rows 100/116/117/120):
 * a request retires the exact generation and records a durable intent in
 * one transaction; the executing phase holds the lease row `FOR UPDATE`
 * across the rename into the private trash disk, then finalizes and
 * unlinks after commit. Recovery re-enters the same idempotent phase, and
 * a stale worker can only ever touch its own retired key.
 */
final class MediaDeletionCoordinator
{
    public function __construct(
        private readonly MediaObjectLease $lease,
        private readonly MediaGenerationRegistry $generations,
    ) {}

    /** Request a deletion; returns false only when another store-reference keeps the object live. */
    public function requestDeletion(int|string $mediaId): bool
    {
        /** @var Media|null $media */
        $media = Media::query()->find((int) $mediaId);

        if ($media === null) {
            return true; // Idempotent: the logical reference is already gone.
        }

        $key = (string) $media->{MediaSchema::PATH};
        $disk = $media->{MediaSchema::DISK} instanceof MediaDiskEnum
            ? $media->{MediaSchema::DISK}->value
            : (string) $media->{MediaSchema::DISK};
        $objectKey = MediaObjectKey::isValid($key) ? $key : null;
        $hold = $this->lease->acquire($key);

        try {
            $intentId = DB::transaction(function () use ($mediaId, $key, $disk, $objectKey, $hold): ?int {
                // Lock ordering: generation row first, then reference rows.
                $generation = $objectKey !== null ? $this->generations->lockForUpdate($objectKey) : null;

                if (Media::query()->where(MediaSchema::PATH, $key)->whereKeyNot((int) $mediaId)->exists()) {
                    // Another live reference — remove only this reference;
                    // no retirement and no intent for a still-used object.
                    $this->deleteReference((int) $mediaId);

                    return null;
                }

                $intentId = $this->activeIntentId($key);

                if ($intentId === null) {
                    $intentId = (int) DB::table(MediaDeletionIntentSchema::TABLE)->insertGetId([
                        TenantColumn::TENANT_ID => TenantWriteStamp::tenantIdForWrite(),
                        MediaDeletionIntentSchema::OBJECT_KEY => $key,
                        MediaDeletionIntentSchema::DISK => $disk,
                        MediaDeletionIntentSchema::OWNER_TOKEN => $hold['owner_token'],
                        MediaDeletionIntentSchema::GENERATION => $hold['generation'],
                        MediaDeletionIntentSchema::STATUS => MediaDeletionIntentStatusEnum::PENDING->value,
                    ]);
                }

                if ($generation !== null) {
                    $this->generations->retire($objectKey);
                }

                $this->deleteReference((int) $mediaId);

                return $intentId;
            });

            if ($intentId !== null) {
                $this->executeIntent($key, $hold, $intentId);
            }

            return true;
        } finally {
            $this->lease->expireBestEffort($hold);
        }
    }

    /**
     * Execute (or recover) one intent. A fresh lease is taken when no hold
     * is supplied — recovery deliberately does not trust an old owner.
     *
     * @param  array{object_key: string, owner_token: string, generation: int}|null  $hold
     */
    public function executeIntent(?string $objectKey = null, ?array $hold = null, ?int $intentId = null): bool
    {
        $intent = $this->findIntent($objectKey, $intentId);

        if ($intent === null || ! in_array(
            $intent->{MediaDeletionIntentSchema::STATUS},
            [MediaDeletionIntentStatusEnum::PENDING->value, MediaDeletionIntentStatusEnum::EXECUTING->value],
            true,
        )) {
            return true; // Terminal intent: idempotent no-op.
        }

        $key = (string) $intent->{MediaDeletionIntentSchema::OBJECT_KEY};
        $hold ??= $this->lease->acquire($key, $this->acquireTimeout());

        try {
            $outcome = $this->lease->fenceForUpdate($hold, function (Connection $connection) use ($intent, $hold, $key): array {
                $current = TenantQueryScope::apply($connection->table(MediaDeletionIntentSchema::TABLE)
                    ->where('id', $intent->id)
                    ->lockForUpdate())
                    ->first();

                if ($current === null || ! in_array(
                    $current->{MediaDeletionIntentSchema::STATUS},
                    [MediaDeletionIntentStatusEnum::PENDING->value, MediaDeletionIntentStatusEnum::EXECUTING->value],
                    true,
                )) {
                    return ['status' => 'done'];
                }

                // A reclaimed lease carries a new identity; the intent's
                // target key and status machine are unchanged.
                if ((string) $current->{MediaDeletionIntentSchema::OWNER_TOKEN} !== $hold['owner_token']
                    || (int) $current->{MediaDeletionIntentSchema::GENERATION} !== $hold['generation']) {
                    TenantQueryScope::apply($connection->table(MediaDeletionIntentSchema::TABLE)
                        ->where('id', $intent->id))
                        ->update([
                            MediaDeletionIntentSchema::OWNER_TOKEN => $hold['owner_token'],
                            MediaDeletionIntentSchema::GENERATION => $hold['generation'],
                        ]);
                }

                if (Media::query()->where(MediaSchema::PATH, $key)->exists()) {
                    // A new reference appeared (it points at a fresh
                    // generation): cancellation never un-retires the old one.
                    $this->setStatus($intent->id, MediaDeletionIntentStatusEnum::CANCELLED);

                    return ['status' => 'cancelled'];
                }

                if ($current->{MediaDeletionIntentSchema::STATUS} === MediaDeletionIntentStatusEnum::PENDING->value) {
                    $this->setStatus($intent->id, MediaDeletionIntentStatusEnum::EXECUTING);
                }

                $disk = (string) $current->{MediaDeletionIntentSchema::DISK};
                $paths = $this->filesFor($disk, $key);
                $trashed = [];

                foreach ($paths as $path) {
                    $trashed[] = $this->moveToTrash(
                        $disk,
                        $path,
                        (int) TenantWriteStamp::tenantIdForWrite(),
                    );
                }

                return ['status' => 'executing', 'paths' => $trashed];
            });
        } catch (Throwable $e) {
            // Ambiguous storage failure leaves the intent executing for a
            // later idempotent recovery; no live object can be lost.
            report($e);

            return false;
        }

        if ($outcome['status'] === 'executing') {
            $this->setStatus($intent->id, MediaDeletionIntentStatusEnum::DONE);
            $this->unlinkTrash($outcome['paths']);
        }

        return true;
    }

    /** Recovery entry point (§6.4): process an executing intent by id. */
    public function recoverIntent(int $intentId): bool
    {
        return $this->executeIntent(null, null, $intentId);
    }

    public function hasActiveIntent(string $objectKey): bool
    {
        return $this->activeIntentId($objectKey) !== null;
    }

    /**
     * Publication must resolve an active intent before committing a new
     * reference. False means "retry later" — another worker still owns the
     * key's lease.
     */
    public function resolveActiveIntentBeforePublication(string $objectKey): bool
    {
        $intentId = $this->activeIntentId($objectKey);

        if ($intentId === null) {
            return true;
        }

        if (! $this->executeIntent($objectKey, null, $intentId)) {
            return false;
        }

        return $this->activeIntentId($objectKey) === null;
    }

    private function acquireTimeout(): int
    {
        return max(0, (int) config('media.locks.acquire_timeout_seconds', 10));
    }

    private function deleteReference(int $mediaId): void
    {
        TenantQueryScope::apply(DB::table(MediaSchema::TABLE)->where('id', $mediaId))->delete();
        TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)
            ->where(MediaOutboxSchema::MEDIA_ID, $mediaId))->delete();
    }

    private function activeIntentId(string $objectKey): ?int
    {
        $row = TenantQueryScope::apply(DB::table(MediaDeletionIntentSchema::TABLE)
            ->where(MediaDeletionIntentSchema::OBJECT_KEY, $objectKey)
            ->whereIn(MediaDeletionIntentSchema::STATUS, [
                MediaDeletionIntentStatusEnum::PENDING->value,
                MediaDeletionIntentStatusEnum::EXECUTING->value,
            ]))
            ->first(['id']);

        return $row === null ? null : (int) $row->id;
    }

    private function findIntent(?string $objectKey, ?int $intentId): ?object
    {
        $query = TenantQueryScope::apply(DB::table(MediaDeletionIntentSchema::TABLE));

        if ($intentId !== null) {
            return $query->where('id', $intentId)->first();
        }

        if ($objectKey === null) {
            return null;
        }

        return $query->where(MediaDeletionIntentSchema::OBJECT_KEY, $objectKey)
            ->whereIn(MediaDeletionIntentSchema::STATUS, [
                MediaDeletionIntentStatusEnum::PENDING->value,
                MediaDeletionIntentStatusEnum::EXECUTING->value,
            ])
            ->orderBy('id')
            ->first();
    }

    private function setStatus(int $intentId, MediaDeletionIntentStatusEnum $status): void
    {
        TenantQueryScope::apply(DB::table(MediaDeletionIntentSchema::TABLE)->where('id', $intentId))
            ->update([MediaDeletionIntentSchema::STATUS => $status->value]);
    }

    /**
     * Exact validated key plus its derived variants (same object base in
     * the same per-store directory). Never a hash-only directory scan.
     *
     * @return list<string>
     */
    private function filesFor(string $disk, string $key): array
    {
        $paths = [$key];
        $base = pathinfo($key, PATHINFO_FILENAME);
        $directory = str_contains($key, '/') ? preg_replace('/\/[^\/]+$/', '', $key) : '';

        if ($directory !== null && $directory !== '') {
            try {
                foreach (Storage::disk($disk)->files($directory) as $path) {
                    if (str_starts_with($path, $directory.'/'.$base) && ! in_array($path, $paths, true)) {
                        $paths[] = $path;
                    }
                }
            } catch (Throwable) {
                // A missing directory simply means there are no variants.
            }
        }

        return $paths;
    }

    /**
     * Rename the exact validated object into the private trash while the
     * lease row is locked. Local disks share one physical filesystem, so a
     * native rename is atomic; remote disks fall back to copy+delete inside
     * the same critical section.
     */
    private function moveToTrash(string $disk, string $path, int $tenantId): string
    {
        $trashPath = MediaObjectKey::trashKey($path, $tenantId);
        $source = Storage::disk($disk);
        $trash = Storage::disk(MediaSchema::TRASH_DISK);

        if (! $source->exists($path)) {
            return $trashPath;
        }

        try {
            $from = $source->path($path);
            $to = $trash->path($trashPath);

            if (is_file($from)) {
                if (! is_dir(dirname($to)) && ! @mkdir(dirname($to), 0755, true) && ! is_dir(dirname($to))) {
                    throw new RuntimeException('cannot create trash directory');
                }

                if (@rename($from, $to)) {
                    return $trashPath;
                }
            }
        } catch (Throwable) {
            // A remote or unavailable disk has no local path; fall through.
        }

        $trash->put($trashPath, (string) $source->get($path));
        $source->delete($path);

        return $trashPath;
    }

    /** @param  list<string>  $paths */
    private function unlinkTrash(array $paths): void
    {
        foreach ($paths as $path) {
            try {
                Storage::disk(MediaSchema::TRASH_DISK)->delete($path);
            } catch (Throwable) {
                // Trash collection is idempotent and outside the critical
                // section; a leftover is invisible to the public namespace.
            }
        }
    }
}
