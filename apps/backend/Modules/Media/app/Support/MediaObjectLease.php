<?php

namespace Modules\Media\Support;

use Illuminate\Database\Connection;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Tenancy\TenantQueryScope;
use Modules\Core\Support\Tenancy\TenantWriteStamp;
use Modules\Core\Support\Transfer\TransferClock;
use Modules\Media\Schemas\MediaObjectLock\MediaObjectLockSchema;
use RuntimeException;
use Throwable;

/**
 * The per-key database lease (multi-tenancy §6.4): one row per exact
 * object key, with a UUID owner token, a fencing generation advanced only
 * by reclamation, and a DB-clock expiry. Expiry/ownership decisions are
 * made in SQL (clock_timestamp on PostgreSQL, strftime on SQLite), never
 * from the application clock.
 *
 * @phpstan-type Hold array{object_key: string, owner_token: string, generation: int}
 */
final class MediaObjectLease
{
    private const int RETRY_MICROSECONDS = 250_000;

    /**
     * @return Hold
     */
    public function acquire(string $objectKey, ?int $ttlSeconds = null): array
    {
        $connection = DB::connection();
        $ttl = max(1, $ttlSeconds ?? (int) config('media.locks.lease_ttl_seconds', 300));
        $token = (string) Str::uuid();
        $deadline = microtime(true) + max(0, (int) config('media.locks.acquire_timeout_seconds', 10));

        do {
            if ($this->tryInsert($connection, $objectKey, $token, $ttl)) {
                return ['object_key' => $objectKey, 'owner_token' => $token, 'generation' => 1];
            }

            $generation = $this->tryReclaim($connection, $objectKey, $token, $ttl);

            if ($generation !== null) {
                return ['object_key' => $objectKey, 'owner_token' => $token, 'generation' => $generation];
            }

            usleep(self::RETRY_MICROSECONDS);
        } while (microtime(true) < $deadline);

        throw new RuntimeException('media_lease_busy');
    }

    /**
     * Renew a live lease; an expired owner can never renew itself back in.
     *
     * @phpstan-param Hold $hold
     */
    public function renew(array $hold, ?int $ttlSeconds = null): bool
    {
        $connection = DB::connection();
        $ttl = max(1, $ttlSeconds ?? (int) config('media.locks.lease_ttl_seconds', 300));

        return $this->guardedUpdate($connection, $hold, [
            MediaObjectLockSchema::HEARTBEAT_AT => $connection->raw(TransferClock::now($connection)),
            MediaObjectLockSchema::EXPIRES_AT => $connection->raw(TransferClock::nowPlus($connection, $ttl)),
        ]) === 1;
    }

    /**
     * Fail closed before any filesystem or authoritative work.
     *
     * @phpstan-param Hold $hold
     */
    public function assertOwned(array $hold): void
    {
        $connection = DB::connection();
        $row = TenantQueryScope::apply($connection->table(MediaObjectLockSchema::TABLE)
            ->where(MediaObjectLockSchema::OBJECT_KEY, $hold['object_key'])
            ->where(MediaObjectLockSchema::OWNER_TOKEN, $hold['owner_token'])
            ->where(MediaObjectLockSchema::GENERATION, $hold['generation'])
            ->where(MediaObjectLockSchema::EXPIRES_AT, '>', $connection->raw(TransferClock::now($connection))))
            ->first();

        if ($row === null) {
            throw new RuntimeException('media_lease_lost');
        }
    }

    /**
     * Hold the lock row `FOR UPDATE` across the whole callback. Every lease
     * transfer/renew writes this same row, so no newer owner can appear
     * while a filesystem critical section is in flight.
     *
     * @template T
     *
     * @param  callable(Connection): T  $work
     *
     * @phpstan-param Hold $hold
     *
     * @return T
     */
    public function fenceForUpdate(array $hold, callable $work): mixed
    {
        return DB::transaction(function () use ($hold, $work): mixed {
            $connection = DB::connection();
            $row = TenantQueryScope::apply($connection->table(MediaObjectLockSchema::TABLE)
                ->where(MediaObjectLockSchema::OBJECT_KEY, $hold['object_key'])
                ->lockForUpdate())
                ->first();

            if ($row === null
                || (string) $row->{MediaObjectLockSchema::OWNER_TOKEN} !== $hold['owner_token']
                || (int) $row->{MediaObjectLockSchema::GENERATION} !== $hold['generation']) {
                throw new RuntimeException('media_lease_lost');
            }

            // The DB-clock expiry check must use clock_timestamp() even
            // when this transaction began before the lease expired.
            $this->assertOwned($hold);

            return $work($connection);
        });
    }

    /**
     * Best-effort release: only this owner/generation may expire the row.
     *
     * @phpstan-param Hold $hold
     */
    public function expireBestEffort(array $hold): void
    {
        try {
            $connection = DB::connection();
            $this->guardedUpdate($connection, $hold, [
                MediaObjectLockSchema::EXPIRES_AT => $connection->raw(TransferClock::now($connection)),
            ]);
        } catch (Throwable) {
            // A failed release only means the lease dies at its natural
            // expiry — the ownership row check remains the source of truth.
        }
    }

    /**
     * @param  array<string, mixed>  $values
     *
     * @phpstan-param Hold $hold
     */
    private function guardedUpdate(Connection $connection, array $hold, array $values): int
    {
        return TenantQueryScope::apply($connection->table(MediaObjectLockSchema::TABLE)
            ->where(MediaObjectLockSchema::OBJECT_KEY, $hold['object_key'])
            ->where(MediaObjectLockSchema::OWNER_TOKEN, $hold['owner_token'])
            ->where(MediaObjectLockSchema::GENERATION, $hold['generation'])
            ->where(MediaObjectLockSchema::EXPIRES_AT, '>', $connection->raw(TransferClock::now($connection))))
            ->update($values);
    }

    private function tryInsert(Connection $connection, string $objectKey, string $token, int $ttl): bool
    {
        try {
            $connection->transaction(function () use ($connection, $objectKey, $token, $ttl): void {
                $connection->table(MediaObjectLockSchema::TABLE)->insert([
                    TenantColumn::TENANT_ID => TenantWriteStamp::tenantIdForWrite(),
                    MediaObjectLockSchema::OBJECT_KEY => $objectKey,
                    MediaObjectLockSchema::OWNER_TOKEN => $token,
                    MediaObjectLockSchema::GENERATION => 1,
                    MediaObjectLockSchema::HEARTBEAT_AT => $connection->raw(TransferClock::now($connection)),
                    MediaObjectLockSchema::EXPIRES_AT => $connection->raw(TransferClock::nowPlus($connection, $ttl)),
                ]);
            });

            return true;
        } catch (QueryException) {
            return false; // Unique violation: a lease row already exists.
        }
    }

    private function tryReclaim(Connection $connection, string $objectKey, string $token, int $ttl): ?int
    {
        $reclaimed = TenantQueryScope::apply($connection->table(MediaObjectLockSchema::TABLE)
            ->where(MediaObjectLockSchema::OBJECT_KEY, $objectKey)
            ->where(MediaObjectLockSchema::EXPIRES_AT, '<=', $connection->raw(TransferClock::now($connection))))
            ->update([
                MediaObjectLockSchema::OWNER_TOKEN => $token,
                MediaObjectLockSchema::GENERATION => $connection->raw(MediaObjectLockSchema::GENERATION.' + 1'),
                MediaObjectLockSchema::HEARTBEAT_AT => $connection->raw(TransferClock::now($connection)),
                MediaObjectLockSchema::EXPIRES_AT => $connection->raw(TransferClock::nowPlus($connection, $ttl)),
            ]);

        if ($reclaimed !== 1) {
            return null;
        }

        return (int) TenantQueryScope::apply($connection->table(MediaObjectLockSchema::TABLE)
            ->where(MediaObjectLockSchema::OBJECT_KEY, $objectKey)
            ->where(MediaObjectLockSchema::OWNER_TOKEN, $token))
            ->value(MediaObjectLockSchema::GENERATION);
    }
}
