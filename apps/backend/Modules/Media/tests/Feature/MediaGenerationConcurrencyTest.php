<?php

use Illuminate\Database\Connection;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Media\Gateways\MediaReferenceLock;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationStatusEnum;
use Modules\Media\Schemas\MediaObjectLock\MediaObjectLockSchema;
use Modules\Media\Schemas\MediaOutbox\MediaOutboxSchema;
use Modules\Media\Support\MediaDeletionCoordinator;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;
use Modules\Media\Support\MediaPublicationProcessor;

/**
 * The two PostgreSQL races of multi-tenancy §6.4 rows 112/123. Separate
 * files use DatabaseMigrations (no outer RefreshDatabase transaction), and
 * each test opens a second named Laravel connection with a genuinely
 * independent PDO. `lock_timeout` makes the expected blocking observable;
 * every transaction is rolled back or committed in `finally`.
 */
uses(DatabaseMigrations::class);

function mediaRaceKey(string $seed): string
{
    return MediaObjectKey::build(1, hash('sha256', $seed), 'jpg');
}

function mediaRaceGeneration(string $key, string $status = MediaObjectGenerationStatusEnum::ELIGIBLE->value): void
{
    DB::table(MediaObjectGenerationSchema::TABLE)->insert([
        TenantColumn::TENANT_ID => 1,
        MediaObjectGenerationSchema::OBJECT_KEY => $key,
        MediaObjectGenerationSchema::STATUS => $status,
    ]);
}

function mediaRaceMedia(string $path): Media
{
    return app(TenantContext::class)->runForTenant(1, static fn (): Media => Media::query()->create([
        MediaSchema::USER_ID => 1,
        MediaSchema::DISK => 'public',
        MediaSchema::PATH => $path,
        MediaSchema::NAME => 'race',
        MediaSchema::FILENAME => basename($path),
        MediaSchema::EXTENSION => 'jpg',
        MediaSchema::MIME_TYPE => 'image/jpeg',
        MediaSchema::SIZE => 8,
    ]));
}

/** @return array{0: string, 1: Connection} */
function mediaRaceSecondConnection(): array
{
    $default = (string) config('database.default');
    config(['database.connections.media_generation_second' => config('database.connections.'.$default)]);
    $second = DB::connection('media_generation_second');

    // A genuinely separate PDO, not the default connection's handle.
    expect($second->getPdo())->not->toBe(DB::connection()->getPdo());

    return [$default, $second];
}

it('blocks lease reclamation while an unlink transaction holds the lock row', function () {
    if (DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Row locks need PostgreSQL — run with DB_CONNECTION=pgsql.');
    }

    [$default, $second] = mediaRaceSecondConnection();
    $key = mediaRaceKey('lease reclamation');
    $lockId = DB::table(MediaObjectLockSchema::TABLE)->insertGetId([
        TenantColumn::TENANT_ID => 1,
        MediaObjectLockSchema::OBJECT_KEY => $key,
        MediaObjectLockSchema::OWNER_TOKEN => (string) Str::uuid(),
        MediaObjectLockSchema::GENERATION => 1,
        MediaObjectLockSchema::HEARTBEAT_AT => DB::raw('clock_timestamp()'),
        MediaObjectLockSchema::EXPIRES_AT => DB::raw("clock_timestamp() + interval '1 hour'"),
    ]);

    // Connection A holds the lease row for the whole unlink critical section.
    DB::beginTransaction();
    expect((int) DB::table(MediaObjectLockSchema::TABLE)->where('id', $lockId)->lockForUpdate()->first()->id)->toBe($lockId);

    try {
        // Connection B must block on that exact row, not silently advance
        // the fencing generation underneath the in-flight unlink.
        $second->statement("SET lock_timeout = '1s'");

        expect(fn () => $second->table(MediaObjectLockSchema::TABLE)->where('id', $lockId)->update([
            MediaObjectLockSchema::OWNER_TOKEN => (string) Str::uuid(),
            MediaObjectLockSchema::GENERATION => DB::raw(MediaObjectLockSchema::GENERATION.' + 1'),
            MediaObjectLockSchema::HEARTBEAT_AT => DB::raw('clock_timestamp()'),
            MediaObjectLockSchema::EXPIRES_AT => DB::raw("clock_timestamp() + interval '1 hour'"),
        ]))->toThrow(QueryException::class);

        DB::commit();
        $second->statement('SET lock_timeout = 0');

        expect($second->table(MediaObjectLockSchema::TABLE)->where('id', $lockId)->update([
            MediaObjectLockSchema::OWNER_TOKEN => (string) Str::uuid(),
            MediaObjectLockSchema::GENERATION => DB::raw(MediaObjectLockSchema::GENERATION.' + 1'),
            MediaObjectLockSchema::HEARTBEAT_AT => DB::raw('clock_timestamp()'),
            MediaObjectLockSchema::EXPIRES_AT => DB::raw("clock_timestamp() + interval '1 hour'"),
        ]))->toBe(1)
            ->and((int) DB::table(MediaObjectLockSchema::TABLE)->where('id', $lockId)->value(MediaObjectLockSchema::GENERATION))->toBe(2);
    } finally {
        if (DB::transactionLevel() > 0) {
            DB::rollBack();
        }

        $second->statement('SET lock_timeout = 0');
        DB::setDefaultConnection($default);
    }
});

it('serializes attach-vs-retire on the generation row in both orderings', function () {
    if (DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Row locks need PostgreSQL — run with DB_CONNECTION=pgsql.');
    }

    [$default, $second] = mediaRaceSecondConnection();
    $context = app(TenantContext::class);
    $coordinator = app(MediaDeletionCoordinator::class);
    $registries = [
        'generations' => app(MediaGenerationRegistry::class),
        'publication' => app(MediaPublicationProcessor::class),
        'referenceLock' => app(MediaReferenceLock::class),
    ];

    Storage::fake('public');
    Storage::fake('trash');
    $second->statement("SET lock_timeout = '1s'");

    try {
        // Ordering 1: A attaches while holding the generation row; B's
        // retirement must block, then see the new live reference.
        $firstKey = mediaRaceKey('attach before retire');
        mediaRaceGeneration($firstKey);
        Storage::disk('public')->put($firstKey, 'first object');
        $firstReference = mediaRaceMedia($firstKey);

        DB::beginTransaction();
        DB::table(MediaObjectGenerationSchema::TABLE)->where(MediaObjectGenerationSchema::OBJECT_KEY, $firstKey)->lockForUpdate()->first();
        $attachedId = (int) DB::table(MediaSchema::TABLE)->insertGetId([
            TenantColumn::TENANT_ID => 1,
            MediaSchema::USER_ID => 1,
            MediaSchema::DISK => 'public',
            MediaSchema::PATH => $firstKey,
            MediaSchema::NAME => 'race',
            MediaSchema::FILENAME => basename($firstKey),
            MediaSchema::EXTENSION => 'jpg',
            MediaSchema::MIME_TYPE => 'image/jpeg',
            MediaSchema::SIZE => 8,
        ]);

        $blocked = null;
        try {
            DB::setDefaultConnection('media_generation_second');
            $coordinator->requestDeletion((int) $firstReference->getKey());
        } catch (QueryException $exception) {
            $blocked = $exception;
        } finally {
            DB::setDefaultConnection($default);
        }

        expect($blocked)->toBeInstanceOf(QueryException::class);

        DB::commit();

        DB::setDefaultConnection('media_generation_second');
        $deleted = $coordinator->requestDeletion((int) $firstReference->getKey());
        DB::setDefaultConnection($default);

        expect($deleted)->toBeTrue()
            ->and(DB::table(MediaObjectGenerationSchema::TABLE)
                ->where(MediaObjectGenerationSchema::OBJECT_KEY, $firstKey)
                ->value(MediaObjectGenerationSchema::STATUS))->toBe(MediaObjectGenerationStatusEnum::ELIGIBLE->value)
            ->and(DB::table(MediaSchema::TABLE)->where('id', $attachedId)->exists())->toBeTrue()
            ->and(DB::table(MediaSchema::TABLE)->where('id', $firstReference->getKey())->exists())->toBeFalse();
        Storage::disk('public')->assertExists($firstKey);

        // Ordering 2: B retires first; A's locked attach read sees retired,
        // so it publishes a fresh generation instead of reusing the old key.
        $secondKey = mediaRaceKey('retire before attach');
        $secondHash = (string) MediaObjectKey::hashOf($secondKey);
        mediaRaceGeneration($secondKey);
        Storage::disk('public')->put($secondKey, 'second object');
        $doomedReference = mediaRaceMedia($secondKey);

        DB::setDefaultConnection('media_generation_second');
        $retired = $coordinator->requestDeletion((int) $doomedReference->getKey());
        DB::setDefaultConnection($default);

        expect($retired)->toBeTrue()
            ->and(DB::table(MediaObjectGenerationSchema::TABLE)
                ->where(MediaObjectGenerationSchema::OBJECT_KEY, $secondKey)
                ->value(MediaObjectGenerationSchema::STATUS))->toBe(MediaObjectGenerationStatusEnum::RETIRED->value);
        Storage::disk('public')->assertMissing($secondKey);
        Storage::disk('trash')->assertMissing(MediaObjectKey::trashKey($secondKey, 1));

        $staging = '.staging/media/'.Str::uuid()->toString().'.jpg';
        // Hash verification is authoritative: the staged bytes must match
        // the hash declared by the outbox row (the fixture's seed).
        Storage::disk('public')->put($staging, 'retire before attach');
        $attachTarget = mediaRaceMedia($secondKey);
        DB::table(MediaOutboxSchema::TABLE)->insert([
            TenantColumn::TENANT_ID => 1,
            MediaOutboxSchema::MEDIA_ID => $attachTarget->getKey(),
            MediaOutboxSchema::EXPECTED_HASH => $secondHash,
            MediaOutboxSchema::STAGING_PATH => $staging,
            MediaOutboxSchema::FINAL_KEY => MediaObjectKey::build(1, $secondHash, 'jpg'),
            MediaOutboxSchema::STATUS => MediaOutboxSchema::STATUS_PENDING,
        ]);

        expect(fn () => $context->runForTenant(1, static function () use ($registries, $attachTarget): void {
            $registries['referenceLock']->withGenerationLock((int) $attachTarget->getKey(), static fn () => null);
        }))->toThrow(RuntimeException::class, 'media_generation_retired');

        expect($context->runForTenant(1, static fn (): bool => $registries['publication']->processEntry((int) DB::table(MediaOutboxSchema::TABLE)
            ->where(MediaOutboxSchema::MEDIA_ID, $attachTarget->getKey())
            ->value('id'))))->toBeTrue();

        $freshPath = (string) DB::table(MediaSchema::TABLE)->where('id', $attachTarget->getKey())->value(MediaSchema::PATH);

        expect($freshPath)->not->toBe($secondKey)
            ->and(MediaObjectKey::hashOf($freshPath))->toBe($secondHash)
            ->and(DB::table(MediaObjectGenerationSchema::TABLE)
                ->where(MediaObjectGenerationSchema::OBJECT_KEY, $freshPath)
                ->value(MediaObjectGenerationSchema::STATUS))->toBe(MediaObjectGenerationStatusEnum::ELIGIBLE->value)
            ->and(DB::table(MediaObjectGenerationSchema::TABLE)
                ->where(MediaObjectGenerationSchema::OBJECT_KEY, $secondKey)
                ->value(MediaObjectGenerationSchema::STATUS))->toBe(MediaObjectGenerationStatusEnum::RETIRED->value)
            ->and($context->runForTenant(1, static fn () => app(MediaGatewayInterface::class)->findById($attachTarget->getKey())?->path))->toBe($freshPath);
        Storage::disk('public')->assertExists($freshPath);
    } finally {
        if (DB::transactionLevel() > 0) {
            DB::rollBack();
        }

        DB::setDefaultConnection($default);
        $second->statement('SET lock_timeout = 0');
    }
});
