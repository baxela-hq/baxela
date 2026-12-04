<?php

namespace Modules\Media\Support;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Core\Support\Tenancy\TenantQueryScope;
use Modules\Core\Support\Tenancy\TenantWriteStamp;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationStatusEnum;

/**
 * The durable authority for object reuse (multi-tenancy §6.4, rows 122/123):
 * every reference-set mutation locks this row FIRST, then rechecks status
 * and reference state, and only then touches media rows. `lockForUpdate()`
 * must be called inside the caller's transaction; the lock is held until
 * that transaction commits.
 */
final class MediaGenerationRegistry
{
    public function __construct(private readonly TenantContext $context) {}

    /** Must be called inside a transaction; the row lock lasts until commit. */
    public function lockForUpdate(string $objectKey): ?object
    {
        return TenantQueryScope::apply(DB::table(MediaObjectGenerationSchema::TABLE)
            ->where(MediaObjectGenerationSchema::OBJECT_KEY, $objectKey)
            ->lockForUpdate())
            ->first();
    }

    /** An eligible exact generation for this store's hash, if one survives. */
    public function findReusable(string $hash): ?string
    {
        $rows = TenantQueryScope::apply(DB::table(MediaObjectGenerationSchema::TABLE)
            ->where(MediaObjectGenerationSchema::STATUS, MediaObjectGenerationStatusEnum::ELIGIBLE->value)
            ->where(MediaObjectGenerationSchema::OBJECT_KEY, 'like', MediaObjectKey::hashPrefix(
                (int) $this->context->tenantId(),
                $hash,
            ))
            ->orderBy('id')
            ->limit(20))
            ->pluck(MediaObjectGenerationSchema::OBJECT_KEY);

        foreach ($rows as $key) {
            $key = (string) $key;

            if (MediaObjectKey::isValid($key) && MediaObjectKey::hashOf($key) === strtolower($hash)) {
                return $key;
            }
        }

        return null;
    }

    /** Written in the same transaction as the object's first reference. */
    public function insertEligible(string $objectKey): void
    {
        try {
            DB::table(MediaObjectGenerationSchema::TABLE)->insert([
                TenantColumn::TENANT_ID => TenantWriteStamp::tenantIdForWrite(),
                MediaObjectGenerationSchema::OBJECT_KEY => $objectKey,
                MediaObjectGenerationSchema::STATUS => MediaObjectGenerationStatusEnum::ELIGIBLE->value,
            ]);
        } catch (QueryException) {
            // A concurrent publication inserted the same exact key first;
            // the caller's subsequent FOR UPDATE read is authoritative.
        }
    }

    /** One-way, application-side guard; the database trigger is the backstop. */
    public function retire(string $objectKey): bool
    {
        return TenantQueryScope::apply(DB::table(MediaObjectGenerationSchema::TABLE)
            ->where(MediaObjectGenerationSchema::OBJECT_KEY, $objectKey)
            ->where(MediaObjectGenerationSchema::STATUS, MediaObjectGenerationStatusEnum::ELIGIBLE->value))
            ->update([MediaObjectGenerationSchema::STATUS => MediaObjectGenerationStatusEnum::RETIRED->value]) === 1;
    }

    public function isRetired(string $objectKey): bool
    {
        $status = TenantQueryScope::apply(DB::table(MediaObjectGenerationSchema::TABLE)
            ->where(MediaObjectGenerationSchema::OBJECT_KEY, $objectKey))
            ->value(MediaObjectGenerationSchema::STATUS);

        return $status === MediaObjectGenerationStatusEnum::RETIRED->value;
    }
}
