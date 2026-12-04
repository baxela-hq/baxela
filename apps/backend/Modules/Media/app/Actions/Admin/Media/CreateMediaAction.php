<?php

namespace Modules\Media\Actions\Admin\Media;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Modules\Core\Contracts\Events\Media\MediaCreatedEvent;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Tenancy\TenantWriteStamp;
use Modules\Core\Utils\Auth;
use Modules\Media\Dtos\Admin\CreateMediaInput;
use Modules\Media\Exceptions\Admin\Media\CreationFailedException;
use Modules\Media\Models\Folder;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Folder\FolderSchema;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Schemas\MediaOutbox\MediaOutboxSchema;
use Modules\Media\Support\MediaObjectKey;
use Modules\Media\Support\MediaPublicationProcessor;
use RuntimeException;
use Throwable;

class CreateMediaAction extends AbstractMediaAction
{
    /**
     * Stage the bytes, then commit the media row (pointing at its staging
     * key) and its publication outbox entry as ONE unit (§6.4). The outbox
     * row carries a provisional generation-unique key with the existing
     * tenant stamp; the publication processor may reuse an eligible
     * generation instead and finalize the exact key atomically.
     *
     * @throws CreationFailedException
     */
    public function handle(CreateMediaInput $input): Media
    {
        $folderId = $input->{MediaSchema::FOLDER_ID};

        if ($folderId !== null) {
            // uploads land only in folders owned by the uploader
            Folder::query()
                ->where(FolderSchema::USER_ID, Auth::id())
                ->findOrFail((int) $folderId);
        }

        $disk = config('filesystems.default');

        try {
            $file = $input->{MediaSchema::REQ_FILE};
            $contents = $file->getContent();
            $hash = hash('sha256', $contents);
            $extension = strtolower($file->extension() ?: 'bin');
            $tenantId = TenantWriteStamp::tenantIdForWrite();

            // Same-filesystem staging sibling (the publication's atomic
            // rename locality); the sweep cleans abandoned staging. The
            // public disk is configured with `throw => false`, so an
            // unwritable staging directory would otherwise fail silently and
            // commit a media row pointing at bytes that were never written —
            // the row would then keep this `.staging` path forever (the
            // publication hash-check fails and the resource exposes a broken
            // URL). Verify the write actually persisted; fail closed if not.
            $stagingDir = '.staging/media';
            Storage::disk($disk)->makeDirectory($stagingDir);
            $stagingPath = $stagingDir.'/'.Str::uuid()->toString().'.'.$extension;

            if (! Storage::disk($disk)->put($stagingPath, $contents)) {
                throw new RuntimeException('media_staging_write_failed');
            }

            $finalKey = MediaObjectKey::build($tenantId, $hash, $extension);

            DB::beginTransaction();

            $record = $this->model->query()->create([
                MediaSchema::USER_ID => Auth::id(),
                MediaSchema::FOLDER_ID => $folderId,
                MediaSchema::DISK => $disk,
                MediaSchema::PATH => $stagingPath,
                MediaSchema::NAME => pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
                MediaSchema::FILENAME => $file->hashName(),
                MediaSchema::EXTENSION => $extension,
                MediaSchema::MIME_TYPE => $file->getMimeType(),
                MediaSchema::SIZE => $file->getSize(),
            ]);

            $outboxId = DB::table(MediaOutboxSchema::TABLE)->insertGetId([
                TenantColumn::TENANT_ID => $tenantId,
                MediaOutboxSchema::MEDIA_ID => $record->getKey(),
                MediaOutboxSchema::EXPECTED_HASH => $hash,
                MediaOutboxSchema::STAGING_PATH => $stagingPath,
                MediaOutboxSchema::FINAL_KEY => $finalKey,
                MediaOutboxSchema::STATUS => MediaOutboxSchema::STATUS_PENDING,
            ]);

            DB::commit();
        } catch (Throwable $t) {
            DB::rollBack();
            report($t);
            throw new CreationFailedException(previous: $t);
        }

        // Publish THIS entry synchronously so the returned resource carries the
        // final key, never the `.staging` intermediate. `process()` would claim
        // the oldest pending row instead — under a backlog (a failed or
        // deferred earlier upload) that would leave the fresh upload staged,
        // and its response would expose a broken `.staging` URL. The outbox row
        // is still the durability; the scheduled processor is the recovery path.
        try {
            app(MediaPublicationProcessor::class)->processEntry($outboxId);
        } catch (Throwable) {
            // Never fail the creation for a deferred publication.
        }

        event(MediaCreatedEvent::fill($record->refresh()->toArray()));

        return $record->refresh();
    }
}
