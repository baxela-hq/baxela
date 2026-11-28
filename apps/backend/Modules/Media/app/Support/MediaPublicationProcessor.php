<?php

namespace Modules\Media\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Modules\Core\Support\Tenancy\TenantQueryScope;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationStatusEnum;
use Modules\Media\Schemas\MediaOutbox\MediaOutboxSchema;
use RuntimeException;
use Throwable;

/**
 * Generation-first outbox publication (multi-tenancy §6.4, rows 79/122):
 * staged bytes are hash-verified, an eligible generation may be reused,
 * and finalization locks the generation row BEFORE the outbox/media rows
 * inside the claim-fenced terminal transaction. The media row always ends
 * up pointing at one exact physical key; its object is fully written
 * before that reference becomes visible.
 */
final class MediaPublicationProcessor
{
    private const array RETRY_REASONS = [
        'media_lease_busy',
        'media_lease_lost',
        'media_generation_retired',
        'media_deletion_intent_active',
    ];

    private readonly int $claimGraceSeconds;

    public function __construct(
        private readonly MediaGenerationRegistry $generations,
        private readonly MediaDeletionCoordinator $deletions,
        private readonly MediaObjectLease $leases,
        private readonly string $disk = '',
        ?int $claimGraceSeconds = null,
        private readonly int $batch = 50,
    ) {
        $this->claimGraceSeconds = $claimGraceSeconds ?? (int) config('media.locks.claim_grace_seconds', 300);
    }

    /** @return array{int, int} [completed, deferred] — called under the entry's tenant. */
    public function process(?int $limit = null): array
    {
        $limit ??= $this->batch;
        $completed = 0;
        $deferred = 0;

        foreach ($this->claimableEntryIds($limit) as $entryId) {
            $this->processEntry($entryId) ? $completed++ : $deferred++;
        }

        return [$completed, $deferred];
    }

    /** Publish one centrally-discovered entry; used by stage 2 of the worker. */
    public function processEntry(int $entryId): bool
    {
        $entry = TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)->where('id', $entryId))->first();

        if ($entry === null) {
            return false;
        }

        $token = (string) Str::uuid();

        if (! $this->claim($entryId, $token)) {
            return false;
        }

        $claimed = TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)->where('id', $entryId))->first();

        if ($claimed === null || $claimed->{MediaOutboxSchema::STATUS} !== MediaOutboxSchema::STATUS_PROCESSING) {
            return false;
        }

        $disk = $this->disk !== '' ? $this->disk : (string) config('filesystems.default');
        $hash = strtolower((string) $claimed->{MediaOutboxSchema::EXPECTED_HASH});
        $staging = (string) $claimed->{MediaOutboxSchema::STAGING_PATH};
        $provisional = (string) $claimed->{MediaOutboxSchema::FINAL_KEY};
        $hold = null;

        try {
            if (! MediaObjectKey::isValid($provisional) || MediaObjectKey::hashOf($provisional) !== $hash) {
                throw new RuntimeException('media_publication_key_invalid');
            }

            // Reuse eligibility reads the durable generation record, not
            // intent history; an active intent is resolved first.
            $reusable = $this->generations->findReusable($hash);

            if ($reusable !== null) {
                if (! $this->deletions->resolveActiveIntentBeforePublication($reusable)) {
                    throw new RuntimeException('media_deletion_intent_active');
                }
            }

            if (! $this->deletions->resolveActiveIntentBeforePublication($provisional)) {
                throw new RuntimeException('media_deletion_intent_active');
            }

            $finalKey = $reusable ?? $provisional;

            // A retirement that landed while this entry was staged makes
            // the provisional key permanently ineligible. §6.4 requires a
            // fresh generation of the same content, never a resurrection.
            if ($finalKey === $provisional && $this->generations->isRetired($provisional)) {
                $finalKey = MediaObjectKey::freshFrom($provisional);
            }

            $contents = Storage::disk($disk)->get($staging);

            if ($contents === null || hash('sha256', $contents) !== $hash) {
                $this->markFailed($entryId, 'staging_hash_mismatch');

                return false;
            }

            if ($reusable === null) {
                // Fully write the new object BEFORE its reference commits.
                Storage::disk($disk)->put($finalKey, $contents);
            }

            $hold = $this->leases->acquire($finalKey, $this->acquireTimeout());

            DB::transaction(function () use ($claimed, $token, $finalKey, $hold): void {
                // Generation row first, held through the media/outbox
                // writes — a concurrent retirement blocks and then sees
                // the new reference (row 123).
                $generation = $this->generations->lockForUpdate($finalKey);
                $this->leases->assertOwned($hold);

                if ($generation !== null
                    && $generation->{MediaObjectGenerationSchema::STATUS} === MediaObjectGenerationStatusEnum::RETIRED->value) {
                    throw new RuntimeException('media_generation_retired');
                }

                if ($this->deletions->hasActiveIntent($finalKey)) {
                    throw new RuntimeException('media_deletion_intent_active');
                }

                if ($generation === null) {
                    $this->generations->insertEligible($finalKey);
                }

                $updated = TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)
                    ->where('id', $claimed->id)
                    ->where(MediaOutboxSchema::CLAIM_TOKEN, $token)
                    ->where(MediaOutboxSchema::CLAIM_EPOCH, $claimed->{MediaOutboxSchema::CLAIM_EPOCH})
                    ->where(MediaOutboxSchema::STATUS, MediaOutboxSchema::STATUS_PROCESSING))
                    ->update([
                        MediaOutboxSchema::STATUS => MediaOutboxSchema::STATUS_DONE,
                        MediaOutboxSchema::FINAL_KEY => $finalKey,
                        MediaOutboxSchema::PUBLISHED_PATH => $finalKey,
                        MediaOutboxSchema::PUBLISHED_AT => now(),
                        MediaOutboxSchema::LAST_ERROR => null,
                    ]);

                if ($updated === 0) {
                    throw new RuntimeException('media_publication_claim_lost');
                }

                TenantQueryScope::apply(DB::table(MediaSchema::TABLE)
                    ->where('id', $claimed->{MediaOutboxSchema::MEDIA_ID}))
                    ->update([MediaSchema::PATH => $finalKey]);
            });
        } catch (Throwable $e) {
            $reason = in_array($e->getMessage(), self::RETRY_REASONS, true) ? $e->getMessage() : null;
            $this->recordFailure((int) $claimed->id, $reason ?? $e->getMessage());

            return false;
        } finally {
            if ($hold !== null) {
                $this->leases->expireBestEffort($hold);
            }
        }

        // Best-effort staging cleanup, after commit — never authoritative.
        try {
            Storage::disk($disk)->delete($staging);
        } catch (Throwable) {
            // The sweep catches leftovers.
        }

        return true;
    }

    private function acquireTimeout(): int
    {
        return max(0, (int) config('media.locks.acquire_timeout_seconds', 10));
    }

    /** Claim a pending entry, or a stale processing one past its grace. */
    private function claim(int $entryId, string $token): bool
    {
        $staleCutoff = now()->subSeconds($this->claimGraceSeconds);

        return TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)
            ->where('id', $entryId)
            ->where(fn ($q) => $q
                ->where(MediaOutboxSchema::STATUS, MediaOutboxSchema::STATUS_PENDING)
                ->orWhere(fn ($q2) => $q2
                    ->where(MediaOutboxSchema::STATUS, MediaOutboxSchema::STATUS_PROCESSING)
                    ->where(MediaOutboxSchema::CLAIMED_AT, '<', $staleCutoff))))
            ->update([
                MediaOutboxSchema::STATUS => MediaOutboxSchema::STATUS_PROCESSING,
                MediaOutboxSchema::CLAIM_TOKEN => $token,
                MediaOutboxSchema::CLAIM_EPOCH => DB::raw(MediaOutboxSchema::CLAIM_EPOCH.' + 1'),
                MediaOutboxSchema::CLAIMED_AT => now(),
                MediaOutboxSchema::ATTEMPTS => DB::raw(MediaOutboxSchema::ATTEMPTS.' + 1'),
            ]) === 1;
    }

    /** @return list<int> */
    private function claimableEntryIds(int $limit): array
    {
        $staleCutoff = now()->subSeconds($this->claimGraceSeconds);

        return TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)
            ->where(fn ($q) => $q
                ->where(MediaOutboxSchema::STATUS, MediaOutboxSchema::STATUS_PENDING)
                ->orWhere(fn ($q2) => $q2
                    ->where(MediaOutboxSchema::STATUS, MediaOutboxSchema::STATUS_PROCESSING)
                    ->where(MediaOutboxSchema::CLAIMED_AT, '<', $staleCutoff)))
            ->orderBy('id')
            ->limit($limit))
            ->pluck('id')
            ->all();
    }

    /** Terminal failure (hash mismatch): staging is kept for review. */
    private function markFailed(int $entryId, string $reason): void
    {
        TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)->where('id', $entryId))
            ->update([
                MediaOutboxSchema::STATUS => MediaOutboxSchema::STATUS_FAILED,
                MediaOutboxSchema::LAST_ERROR => $reason,
            ]);
    }

    private function recordFailure(int $entryId, string $message): void
    {
        TenantQueryScope::apply(DB::table(MediaOutboxSchema::TABLE)
            ->where('id', $entryId)
            ->whereNot(MediaOutboxSchema::STATUS, MediaOutboxSchema::STATUS_DONE))
            ->update([
                MediaOutboxSchema::STATUS => MediaOutboxSchema::STATUS_PENDING,
                MediaOutboxSchema::LAST_ERROR => mb_substr($message, 0, 1024),
            ]);
    }
}
