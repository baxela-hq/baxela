<?php

namespace Modules\Media\Actions\Maintenance;

use Illuminate\Support\Facades\DB;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Transfer\TransferClock;
use Modules\Media\Operations\DiscoverMediaMaintenanceOperation;
use Modules\Media\Schemas\MediaDeletionIntent\MediaDeletionIntentSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationStatusEnum;
use Modules\Media\Schemas\MediaObjectLock\MediaObjectLockSchema;
use Modules\Media\Schemas\MediaOutbox\MediaOutboxSchema;

/**
 * Registered central handler for the media maintenance sweep (§6.7.2).
 * It discovers hints only — never a path, never a write. Stage 2 reloads
 * each record under its own tenant and derives every filesystem target
 * from the validated row.
 */
final class DiscoverMediaMaintenanceAction
{
    /**
     * @return list<array{tenant_id: int, id: int, kind: string}>
     */
    public function execute(DiscoverMediaMaintenanceOperation $operation): array
    {
        $tenant = TenantColumn::TENANT_ID;
        $limit = max(1, $operation->limit);
        $items = [];

        // Non-terminal staging references protect in-flight publications.
        $staging = DB::table(MediaOutboxSchema::TABLE)
            ->select($tenant, 'id')
            ->whereIn(MediaOutboxSchema::STATUS, [
                MediaOutboxSchema::STATUS_DONE,
                MediaOutboxSchema::STATUS_FAILED,
            ])
            ->whereNotNull(MediaOutboxSchema::STAGING_PATH)
            ->orderBy('id')
            ->limit($limit)
            ->get();

        foreach ($staging as $row) {
            $items[] = [
                'tenant_id' => (int) $row->{$tenant},
                'id' => (int) $row->id,
                'kind' => 'outbox-staging',
            ];
        }

        // Expired leases are pruned only after the DB clock proves expiry.
        $clock = TransferClock::now(DB::connection());
        $locks = DB::table(MediaObjectLockSchema::TABLE)
            ->select($tenant, 'id')
            ->where(MediaObjectLockSchema::EXPIRES_AT, '<=', DB::raw($clock))
            ->orderBy('id')
            ->limit($limit)
            ->get();

        foreach ($locks as $row) {
            $items[] = [
                'tenant_id' => (int) $row->{$tenant},
                'id' => (int) $row->id,
                'kind' => 'lock',
            ];
        }

        // Active intents are recovered by the tenant phase; terminal ones
        // are pruned there. The retirement record is never a candidate.
        $intents = DB::table(MediaDeletionIntentSchema::TABLE)
            ->select($tenant, 'id')
            ->orderBy('id')
            ->limit($limit)
            ->get();

        foreach ($intents as $row) {
            $items[] = [
                'tenant_id' => (int) $row->{$tenant},
                'id' => (int) $row->id,
                'kind' => 'intent',
            ];
        }

        $retired = DB::table(MediaObjectGenerationSchema::TABLE)
            ->select($tenant, 'id')
            ->where(MediaObjectGenerationSchema::STATUS, MediaObjectGenerationStatusEnum::RETIRED->value)
            ->orderBy('id')
            ->limit($limit)
            ->get();

        foreach ($retired as $row) {
            $items[] = [
                'tenant_id' => (int) $row->{$tenant},
                'id' => (int) $row->id,
                'kind' => 'trash',
            ];
        }

        return $items;
    }
}
