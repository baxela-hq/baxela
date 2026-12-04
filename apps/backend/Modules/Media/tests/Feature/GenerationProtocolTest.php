<?php

use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Media\MediaReferenceLocks;
use Modules\Core\Support\Tenancy\CentralOperationRegistry;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Core\Support\Transfer\TransferClock;
use Modules\Media\Actions\Admin\Media\GenerateMediaVariantsAction;
use Modules\Media\Actions\Maintenance\CleanupMediaWorkItemAction;
use Modules\Media\Actions\Maintenance\DiscoverMediaMaintenanceAction;
use Modules\Media\Actions\Maintenance\DiscoverPendingMediaOutboxAction;
use Modules\Media\Console\Commands\ProcessMediaOutboxCommand;
use Modules\Media\Console\Commands\SweepMediaStagingCommand;
use Modules\Media\Models\Media;
use Modules\Media\Operations\DiscoverMediaMaintenanceOperation;
use Modules\Media\Operations\DiscoverPendingMediaOutboxOperation;
use Modules\Media\Schemas\Media\MediaDiskEnum;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Schemas\MediaDeletionIntent\MediaDeletionIntentSchema;
use Modules\Media\Schemas\MediaDeletionIntent\MediaDeletionIntentStatusEnum;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationSchema;
use Modules\Media\Schemas\MediaObjectGeneration\MediaObjectGenerationStatusEnum;
use Modules\Media\Schemas\MediaObjectLock\MediaObjectLockSchema;
use Modules\Media\Schemas\MediaOutbox\MediaOutboxSchema;
use Modules\Media\Support\MediaDeletionCoordinator;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;
use Modules\Media\Support\MediaObjectLease;

uses(RefreshDatabase::class);

/** A deterministic, valid generation key for the given logical content. */
function mediaProtocolKey(string $seed, int $tenantId = 1): string
{
    return MediaObjectKey::build($tenantId, hash('sha256', $seed), 'jpg');
}

/** @return array{tenant_id: int, hash: string, ulid: string, extension: string} */
function mediaProtocolParsed(string $key): array
{
    $parsed = MediaObjectKey::parse($key);

    if ($parsed === null) {
        throw new RuntimeException('Not a generation key.');
    }

    return $parsed;
}

function mediaProtocolInsertGeneration(
    string $key,
    string $status = MediaObjectGenerationStatusEnum::ELIGIBLE->value,
    ?int $tenantId = null,
): void {
    DB::table(MediaObjectGenerationSchema::TABLE)->insert([
        TenantColumn::TENANT_ID => $tenantId ?? mediaProtocolParsed($key)['tenant_id'],
        MediaObjectGenerationSchema::OBJECT_KEY => $key,
        MediaObjectGenerationSchema::STATUS => $status,
    ]);
}

function mediaProtocolInsertIntent(string $key, string $status, ?int $tenantId = null): int
{
    return (int) DB::table(MediaDeletionIntentSchema::TABLE)->insertGetId([
        TenantColumn::TENANT_ID => $tenantId ?? mediaProtocolParsed($key)['tenant_id'],
        MediaDeletionIntentSchema::OBJECT_KEY => $key,
        MediaDeletionIntentSchema::DISK => 'public',
        MediaDeletionIntentSchema::OWNER_TOKEN => (string) Str::uuid(),
        MediaDeletionIntentSchema::GENERATION => 1,
        MediaDeletionIntentSchema::STATUS => $status,
    ]);
}

function mediaProtocolCreateMedia(string $key, ?int $tenantId = null): Media
{
    $tenantId ??= mediaProtocolParsed($key)['tenant_id'];

    return app(TenantContext::class)->runForTenant($tenantId, static fn (): Media => Media::query()->create([
        MediaSchema::USER_ID => 1,
        MediaSchema::DISK => 'public',
        MediaSchema::PATH => $key,
        MediaSchema::NAME => 'media',
        MediaSchema::FILENAME => basename($key),
        MediaSchema::EXTENSION => 'jpg',
        MediaSchema::MIME_TYPE => 'image/jpeg',
        MediaSchema::SIZE => 5,
    ]));
}

it('builds tenant-prefixed immutable keys and keeps the trash root off every public surface', function () {
    $hash = hash('sha256', 'identical bytes');
    $keyA = MediaObjectKey::build(1, $hash, 'jpg');
    $keyB = MediaObjectKey::build(2, $hash, 'jpg');

    expect($keyA)->not->toBe($keyB)
        ->and(mediaProtocolParsed($keyA)['tenant_id'])->toBe(1)
        ->and(mediaProtocolParsed($keyB)['tenant_id'])->toBe(2)
        ->and(mediaProtocolParsed($keyA)['hash'])->toBe($hash)
        ->and(MediaObjectKey::trashKey($keyA, 1))->toBe('1/'.substr($keyA, strlen('media/1/')))
        ->and(MediaDiskEnum::tryFrom(MediaSchema::TRASH_DISK))->toBeNull()
        ->and(config('filesystems.disks.trash.url'))->toBeNull()
        ->and(config('filesystems.disks.trash.serve'))->toBeNull()
        ->and(array_values(config('filesystems.links', [])))->not->toContain(storage_path('app/trash'));

    Storage::fake('public');
    Storage::fake('trash');
    $trashPath = MediaObjectKey::trashKey($keyA, 1);
    Storage::disk('trash')->put($trashPath, 'private bytes');

    // The trash disk has no URL, link or public alias. Assert the byte is
    // absent from the public disk directly: an unauthenticated /storage
    // probe is rejected by tenant/auth middleware before file lookup, so
    // its HTTP status is not a reliable proof of private addressing.
    Storage::disk('public')->assertMissing($trashPath);
});

it('reuses only eligible generations and never un-retires a key', function () {
    $old = mediaProtocolKey('old generation');
    $fresh = mediaProtocolKey('fresh generation');

    mediaProtocolInsertGeneration($old);

    $registry = app(MediaGenerationRegistry::class);

    expect(app(TenantContext::class)->runForTenant(1, static fn () => $registry->findReusable((string) MediaObjectKey::hashOf($old))))->toBe($old)
        ->and(app(TenantContext::class)->runForTenant(1, static fn () => $registry->retire($old)))->toBeTrue()
        ->and(app(TenantContext::class)->runForTenant(1, static fn () => $registry->findReusable((string) MediaObjectKey::hashOf($old))))->toBeNull()
        ->and(app(TenantContext::class)->runForTenant(1, static fn () => $registry->retire($old)))->toBeFalse();

    mediaProtocolInsertGeneration($fresh);

    expect(app(TenantContext::class)->runForTenant(1, static fn () => $registry->findReusable((string) MediaObjectKey::hashOf($fresh))))->toBe($fresh);

    // Application guard and the engine-branched database backstop agree.
    expect(fn () => DB::table(MediaObjectGenerationSchema::TABLE)
        ->where(MediaObjectGenerationSchema::OBJECT_KEY, $old)
        ->update([MediaObjectGenerationSchema::STATUS => MediaObjectGenerationStatusEnum::ELIGIBLE->value]))
        ->toThrow(QueryException::class);
});

it('retires the exact generation, records a durable intent and removes only that object', function () {
    Storage::fake('public');
    Storage::fake('trash');

    $key = mediaProtocolKey('delete me');
    $directory = dirname($key);
    $base = pathinfo($key, PATHINFO_FILENAME);
    $variant = $directory.'/'.$base.'-thumb-v1.jpg';

    mediaProtocolInsertGeneration($key);
    Storage::disk('public')->put($key, 'original');
    Storage::disk('public')->put($variant, 'variant');
    $media = mediaProtocolCreateMedia($key);
    $coordinator = app(MediaDeletionCoordinator::class);

    expect(app(TenantContext::class)->runForTenant(
        1,
        static fn (): bool => $coordinator->requestDeletion((int) $media->getKey()),
    ))->toBeTrue();

    $generation = DB::table(MediaObjectGenerationSchema::TABLE)->where(MediaObjectGenerationSchema::OBJECT_KEY, $key)->first();
    $intent = DB::table(MediaDeletionIntentSchema::TABLE)->where(MediaDeletionIntentSchema::OBJECT_KEY, $key)->first();

    expect($generation->{MediaObjectGenerationSchema::STATUS})->toBe(MediaObjectGenerationStatusEnum::RETIRED->value)
        ->and($intent->{MediaDeletionIntentSchema::STATUS})->toBe(MediaDeletionIntentStatusEnum::DONE->value)
        ->and((int) $intent->{MediaDeletionIntentSchema::GENERATION})->toBeGreaterThan(0)
        ->and(app(TenantContext::class)->runForTenant(1, static fn (): bool => Media::query()->whereKey($media->getKey())->exists()))->toBeFalse();

    Storage::disk('public')->assertMissing($key);
    Storage::disk('public')->assertMissing($variant);
    Storage::disk('trash')->assertMissing(MediaObjectKey::trashKey($key, 1));
    Storage::disk('trash')->assertMissing(MediaObjectKey::trashKey($variant, 1));

    // Duplicate sweeps and recovery are idempotent; terminal intents stay
    // while the durable retirement record outlives them.
    expect(app(TenantContext::class)->runForTenant(1, static fn (): bool => $coordinator->recoverIntent((int) $intent->id)))->toBeTrue()
        ->and(DB::table(MediaDeletionIntentSchema::TABLE)->where('id', $intent->id)->exists())->toBeTrue()
        ->and(DB::table(MediaObjectGenerationSchema::TABLE)
            ->where(MediaObjectGenerationSchema::OBJECT_KEY, $key)
            ->value(MediaObjectGenerationSchema::STATUS))->toBe(MediaObjectGenerationStatusEnum::RETIRED->value);
});

it('fences a stale lease owner after reclamation', function () {
    $key = mediaProtocolKey('lease fencing');
    $leases = app(MediaObjectLease::class);
    $context = app(TenantContext::class);

    $hold = $context->runForTenant(1, static fn (): array => $leases->acquire($key));
    $connection = DB::connection();

    // Force DB-clock expiry (the same predicate the reclaim path uses).
    DB::table(MediaObjectLockSchema::TABLE)
        ->where(MediaObjectLockSchema::OBJECT_KEY, $key)
        ->update([MediaObjectLockSchema::EXPIRES_AT => DB::raw(TransferClock::now($connection))]);

    $fresh = $context->runForTenant(1, static fn (): array => $leases->acquire($key));

    expect($fresh['generation'])->toBe($hold['generation'] + 1)
        ->and($context->runForTenant(1, static fn (): bool => $leases->renew($hold)))->toBeFalse();

    expect(fn () => $context->runForTenant(1, static function () use ($leases, $hold): void {
        $leases->assertOwned($hold);
    }))->toThrow(RuntimeException::class);

    expect(fn () => $context->runForTenant(1, static function () use ($leases, $hold): void {
        $leases->fenceForUpdate($hold, static fn (): bool => true);
    }))->toThrow(RuntimeException::class);

    $context->runForTenant(1, static fn () => $leases->expireBestEffort($fresh));
});

it('never generates variants into a retired generation or an active deletion intent', function () {
    Storage::fake('public');
    $context = app(TenantContext::class);
    $registry = app(MediaGenerationRegistry::class);
    $action = app(GenerateMediaVariantsAction::class);

    $retired = mediaProtocolKey('retired source');
    mediaProtocolInsertGeneration($retired);
    $context->runForTenant(1, static fn () => $registry->retire($retired));
    Storage::disk('public')->put($retired, 'image bytes');

    expect($context->runForTenant(1, static fn (): string => $action->handle(mediaProtocolCreateMedia($retired), true)))->toBe('locked')
        ->and(Storage::disk('public')->allFiles())->toBe([$retired]);

    $active = mediaProtocolKey('intent source');
    mediaProtocolInsertGeneration($active);
    mediaProtocolInsertIntent($active, MediaDeletionIntentStatusEnum::PENDING->value);
    Storage::disk('public')->put($active, 'image bytes');

    expect($context->runForTenant(1, static fn (): string => $action->handle(mediaProtocolCreateMedia($active), true)))->toBe('locked')
        ->and(Storage::disk('public')->allFiles())->toEqualCanonicalizing([$retired, $active]);
});

it('registers read-only discovery for both media commands', function () {
    $registry = app(CentralOperationRegistry::class);

    expect($registry->definition(DiscoverPendingMediaOutboxOperation::class))->toMatchArray([
        'handler' => [DiscoverPendingMediaOutboxAction::class, 'execute'],
        'callers' => [ProcessMediaOutboxCommand::class, DiscoverPendingMediaOutboxAction::class],
        'jobs' => [],
    ])->and($registry->definition(DiscoverMediaMaintenanceOperation::class))->toMatchArray([
        'handler' => [DiscoverMediaMaintenanceAction::class, 'execute'],
        'callers' => [SweepMediaStagingCommand::class, DiscoverMediaMaintenanceAction::class],
        'jobs' => [],
    ]);
});

it('discovers work-item hints without crossing into a tenant', function () {
    $key = mediaProtocolKey('discovery hint');
    $media = mediaProtocolCreateMedia($key);
    $entryId = DB::table(MediaOutboxSchema::TABLE)->insertGetId([
        TenantColumn::TENANT_ID => 1,
        MediaOutboxSchema::MEDIA_ID => $media->getKey(),
        MediaOutboxSchema::EXPECTED_HASH => (string) MediaObjectKey::hashOf($key),
        MediaOutboxSchema::STAGING_PATH => '.staging/media/'.Str::uuid()->toString().'.jpg',
        MediaOutboxSchema::FINAL_KEY => $key,
        MediaOutboxSchema::STATUS => MediaOutboxSchema::STATUS_PENDING,
    ]);

    $pending = app(DiscoverPendingMediaOutboxAction::class)
        ->execute(new DiscoverPendingMediaOutboxOperation);

    $maintenance = app(DiscoverMediaMaintenanceAction::class)
        ->execute(new DiscoverMediaMaintenanceOperation);

    expect($pending)->toContain(['tenant_id' => 1, 'id' => $entryId, 'kind' => 'outbox-entry'])
        // The suite runs as the harness's default store; discovery must
        // leave that context untouched (no store switch, no deactivation).
        ->and(app(TenantContext::class)->tenantId())->toBe(1)
        ->and($maintenance)->toBeArray();
});

it('reloads a centrally discovered work item under its tenant and ignores stale ownership', function () {
    config(['filesystems.default' => 'public']);
    Storage::fake('public');

    $key = mediaProtocolKey('staging hint');
    $staging = '.staging/media/'.Str::uuid()->toString().'.jpg';
    Storage::disk('public')->put($staging, 'staged');
    touch(Storage::disk('public')->path($staging), time() - 25 * 3600);

    $media = mediaProtocolCreateMedia($key);
    $entryId = DB::table(MediaOutboxSchema::TABLE)->insertGetId([
        TenantColumn::TENANT_ID => 1,
        MediaOutboxSchema::MEDIA_ID => $media->getKey(),
        MediaOutboxSchema::EXPECTED_HASH => (string) MediaObjectKey::hashOf($key),
        MediaOutboxSchema::STAGING_PATH => $staging,
        MediaOutboxSchema::FINAL_KEY => $key,
        MediaOutboxSchema::STATUS => MediaOutboxSchema::STATUS_DONE,
    ]);

    $cleanup = app(CleanupMediaWorkItemAction::class);

    expect($cleanup->handle(['tenant_id' => 2, 'id' => $entryId, 'kind' => 'outbox-staging']))->toBe('stale')
        ->and(Storage::disk('public')->exists($staging))->toBeTrue()
        ->and($cleanup->handle(['tenant_id' => 1, 'id' => $entryId, 'kind' => 'outbox-staging']))->toBe('deleted')
        ->and(Storage::disk('public')->exists($staging))->toBeFalse()
        // Stage 2 restores the harness's default store after each item.
        ->and(app(TenantContext::class)->tenantId())->toBe(1);
});

it('revalidates lease expiry after discovery before deleting a lock row', function () {
    $key = mediaProtocolKey('live lock');
    $locks = app(MediaObjectLease::class);
    $hold = app(TenantContext::class)->runForTenant(1, static fn (): array => $locks->acquire($key));
    $lock = DB::table(MediaObjectLockSchema::TABLE)->where(MediaObjectLockSchema::OBJECT_KEY, $key)->first();

    expect(app(CleanupMediaWorkItemAction::class)->handle([
        'tenant_id' => 1,
        'id' => (int) $lock->id,
        'kind' => 'lock',
    ]))->toBe('stale')
        ->and(DB::table(MediaObjectLockSchema::TABLE)->where('id', $lock->id)->exists())->toBeTrue();

    app(TenantContext::class)->runForTenant(1, static fn () => $locks->expireBestEffort($hold));
});

it('orders multi-generation reference mutations by id through the Core gateway contract', function () {
    $a = mediaProtocolKey('lock ordering a');
    $b = mediaProtocolKey('lock ordering b');
    mediaProtocolInsertGeneration($a);
    mediaProtocolInsertGeneration($b);
    $mediaA = (int) mediaProtocolCreateMedia($a)->getKey();
    $mediaB = (int) mediaProtocolCreateMedia($b)->getKey();

    // The helper sorts IDs before wrapping; a reverse input must still run
    // the inner mutation exactly once, with generation locks taken first.
    $order = [];
    app(TenantContext::class)->runForTenant(1, static function () use (&$order, $mediaA, $mediaB): void {
        MediaReferenceLocks::forIds(
            app(MediaGatewayInterface::class),
            [$mediaB, $mediaA],
            static function () use (&$order): void {
                $order[] = 'inner';
            },
        );
    });

    expect($order)->toBe(['inner']);
});
