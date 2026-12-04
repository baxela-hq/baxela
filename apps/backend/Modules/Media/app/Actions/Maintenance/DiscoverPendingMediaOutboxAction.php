<?php

namespace Modules\Media\Actions\Maintenance;

use Illuminate\Support\Facades\DB;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Media\Operations\DiscoverPendingMediaOutboxOperation;
use Modules\Media\Schemas\MediaOutbox\MediaOutboxSchema;

/**
 * Registered central handler for outbox discovery (§6.7.2). It reads only
 * across stores and emits work items; the worker re-enters each store
 * before touching an outbox, media row or object.
 */
final class DiscoverPendingMediaOutboxAction
{
    /**
     * @return list<array{tenant_id: int, id: int, kind: string}>
     */
    public function execute(DiscoverPendingMediaOutboxOperation $operation): array
    {
        $tenant = TenantColumn::TENANT_ID;
        $cutoff = now()->subSeconds((int) config('media.locks.claim_grace_seconds', 300));
        $limit = max(1, $operation->limit);

        return DB::table(MediaOutboxSchema::TABLE)
            ->select($tenant, 'id')
            ->where(function ($query) use ($cutoff): void {
                $query->where(MediaOutboxSchema::STATUS, MediaOutboxSchema::STATUS_PENDING)
                    ->orWhere(function ($stale) use ($cutoff): void {
                        $stale->where(MediaOutboxSchema::STATUS, MediaOutboxSchema::STATUS_PROCESSING)
                            ->where(MediaOutboxSchema::CLAIMED_AT, '<', $cutoff);
                    });
            })
            ->orderBy('id')
            ->limit($limit)
            ->get()
            ->map(static fn (object $row): array => [
                'tenant_id' => (int) $row->{$tenant},
                'id' => (int) $row->id,
                'kind' => 'outbox-entry',
            ])
            ->all();
    }
}
