<?php

namespace Modules\Media\Actions\Maintenance;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Core\Support\Tenancy\TenantQueryScope;
use Modules\Core\Support\Transfer\TransferClock;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Schemas\MediaDeletionIntent\MediaDeletionIntentSchema;
use Modules\Media\Schemas\MediaDeletionIntent\MediaDeletionIntentStatusEnum;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationStatusEnum;
use Modules\Media\Schemas\MediaObjectLock\MediaObjectLockSchema;
use Modules\Media\Schemas\MediaOutbox\MediaOutboxSchema;
use Modules\Media\Support\MediaDeletionCoordinator;
use Modules\Media\Support\MediaObjectKey;

/**
 * Stage 2 of the media sweep (§6.7.2): a central hint is never authority.
 * Every item re-enters its tenant, reloads the exact record through the
 * scoped query and revalidates state/lease expiry before touching storage.
 * Filesystem targets always come from the validated row, never the hint.
 */
final class CleanupMediaWorkItemAction
{
    public function __construct(
        private readonly TenantContext $context,
        private readonly MediaDeletionCoordinator $deletions,
    ) {}

    /**
     * @param  array{tenant_id: int, id: int, kind: string}  $item
     */
    public function handle(array $item, int $graceHours = 24, bool $dry = false): string
    {
        $tenantId = (int) $item['tenant_id'];
        $kind = (string) $item['kind'];

        if ($tenantId < 1 || $kind === '') {
            return 'stale';
        }

        return (string) $this->context->runForTenant($tenantId, fn (): string => $this->cleanup(
            $tenantId,
            (int) $item['id'],
            $kind,
            max(1, $graceHours),
            $dry,
        ));
    }

    private function cleanup(int $tenantId, int $id, string $kind, int $graceHours, bool $dry): string
    {
        // runForTenant above is the authorization boundary; this guard is
        // deliberate defence against a caller passing a mismatched item.
        if ($this->context->tenantId() !== $tenantId || $id < 1) {
            return 'stale';
        }

        return match ($kind) {
            'outbox-staging' => $this->cleanStaging($tenantId, $id, $graceHours, $dry),
            'lock' => $this->pruneLock($id, $dry),
            'intent' => $this->handleIntent($id, $dry),
            'trash' => $this->collectTrash($tenantId, $id, $dry),
            default => 'stale',
        };
    }

    private function cleanStaging(int $tenantId, int $id, int $graceHours, bool $dry): string
    {
        $tenantField = TenantColumn::TENANT_ID;
        $entry = TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)->where('id', $id))->first();

        if ($entry === null || (int) $entry->{$tenantField} !== $tenantId) {
            return 'stale';
        }

        if (! in_array($entry->{MediaOutboxSchema::STATUS}, [
            MediaOutboxSchema::STATUS_DONE,
            MediaOutboxSchema::STATUS_FAILED,
        ], true)) {
            return 'stale'; // A live claim still protects this staging file.
        }

        $path = (string) $entry->{MediaOutboxSchema::STAGING_PATH};

        if (! str_starts_with($path, '.staging/media/')) {
            return 'stale';
        }

        $disk = Storage::disk((string) config('filesystems.default'));

        if (! $disk->exists($path)) {
            return 'stale';
        }

        if (time() - (int) $disk->lastModified($path) < $graceHours * 3600) {
            return 'stale';
        }

        if (! $dry) {
            $disk->delete($path);
        }

        return $dry ? 'dry' : 'deleted';
    }

    private function pruneLock(int $id, bool $dry): string
    {
        $connection = DB::connection();
        $lock = TenantQueryScope::apply(DB::table(MediaObjectLockSchema::TABLE)
            ->where('id', $id)
            ->where(MediaObjectLockSchema::EXPIRES_AT, '<=', DB::raw(TransferClock::now($connection))))
            ->first();

        if ($lock === null) {
            return 'stale'; // Renewed or released after discovery.
        }

        if (! $dry) {
            TenantQueryScope::apply(DB::table(MediaObjectLockSchema::TABLE)->where('id', $id))->delete();
        }

        return $dry ? 'dry' : 'pruned';
    }

    private function handleIntent(int $id, bool $dry): string
    {
        $intent = TenantQueryScope::apply(DB::table(MediaDeletionIntentSchema::TABLE)->where('id', $id))->first();

        if ($intent === null) {
            return 'stale';
        }

        $status = (string) $intent->{MediaDeletionIntentSchema::STATUS};

        if (in_array($status, [
            MediaDeletionIntentStatusEnum::PENDING->value,
            MediaDeletionIntentStatusEnum::EXECUTING->value,
        ], true)) {
            if ($dry) {
                return 'dry';
            }

            return $this->deletions->recoverIntent($id) ? 'recovered' : 'deferred';
        }

        if (! $dry) {
            TenantQueryScope::apply(DB::table(MediaDeletionIntentSchema::TABLE)->where('id', $id))->delete();
        }

        return $dry ? 'dry' : 'pruned';
    }

    private function collectTrash(int $tenantId, int $id, bool $dry): string
    {
        $generation = TenantQueryScope::apply(DB::table(MediaObjectGenerationSchema::TABLE)
            ->where('id', $id)
            ->where(MediaObjectGenerationSchema::STATUS, MediaObjectGenerationStatusEnum::RETIRED->value))
            ->first();

        if ($generation === null) {
            return 'stale';
        }

        // The only filesystem target is the exact key on this validated,
        // tenant-owned generation row — never a discovery-supplied path.
        $trashPath = MediaObjectKey::trashKey(
            (string) $generation->{MediaObjectGenerationSchema::OBJECT_KEY},
            $tenantId,
        );

        if (! $dry) {
            Storage::disk(MediaSchema::TRASH_DISK)->delete($trashPath);
        }

        return $dry ? 'dry' : 'collected';
    }
}
