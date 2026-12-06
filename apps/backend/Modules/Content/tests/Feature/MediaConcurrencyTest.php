<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Content\Tests\Feature\HelperTrait;
use Modules\Content\Tests\Support\SpyMediaGateway;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Support\MediaDeletionCoordinator;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaPublicationProcessor;

/**
 * Media against concurrent deletion on PostgreSQL (plan §12 X2, X3,
 * X7, X8, X13). Forked processes; committed fixtures are cleaned up
 * explicitly because the RefreshDatabase transaction is committed to
 * make the rows visible to the children.
 */
uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function (): void {
    if (DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Concurrency interleavings run on PostgreSQL only.');
    }
    $actor = $this->superAdminUser();
    $this->forkActorUserId = (int) $actor->getKey();
    $this->actingAs($actor);
});

it('X2 deletion in flight at the read fails 422, retry succeeds', function () {
    $page = $this->makePageWithTranslation();
    $gen = SpyMediaGateway::generationMedia();
    $key = (string) Media::query()->find($gen)->path;
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock($gen)]);

    $deleter = function () use ($key, $gen): string {
        DB::transaction(function () use ($key, $gen): void {
            app(MediaGenerationRegistry::class)->lockForUpdate($key);
            DB::table('media_object_generations')->where('object_key', $key)->update(['status' => 'retired']);
            DB::table('media_media')->where('id', $gen)->delete();
            usleep(1200000);
        });

        return 'deleted';
    };
    $saver = function () use ($page, $gen): string {
        usleep(300000);

        return $this->saveOutcomeFor((int) $page->getKey(), [$this->heroBlock($gen)], 1)();
    };

    $outcomes = $this->forkChildren([$deleter, $saver]);

    expect($outcomes[0])->toBe('deleted')
        ->and($outcomes[1])->toBe('base:builder.layout.media_missing');

    // Retry: the medium now reads as missing, so the kept reference saves.
    $retry = $this->saveOutcomeFor((int) $page->getKey(), [$this->heroBlock($gen)], 1)();
    expect($retry)->toBe('ok rev 2');

    DB::table('media_object_generations')->where('object_key', $key)->delete();
    $this->cleanupLayoutsForPage((int) $page->getKey());
    $page->forceDelete();
    $this->finishForkCleanup();
});

it('X3 the operation locks first, deletion waits and then deletes', function () {
    $page = $this->makePageWithTranslation();
    $gen = SpyMediaGateway::generationMedia();
    $key = (string) Media::query()->find($gen)->path;
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock($gen)]);

    $saver = function () use ($page, $gen): string {
        return $this->saveOutcomeFor((int) $page->getKey(), [$this->heroBlock($gen)], 1)();
    };
    $deleter = function () use ($gen): string {
        usleep(200000);
        app(MediaDeletionCoordinator::class)->requestDeletion($gen);

        return 'deleted';
    };

    $outcomes = $this->forkChildren([$saver, $deleter]);

    expect($outcomes[0])->toBe('ok rev 2')
        ->and($outcomes[1])->toBe('deleted');

    $kinds = app(MediaGatewayInterface::class)->mediaLockKinds([$gen]);
    expect($kinds)->toBe([]);

    $this->cleanupLayoutsForPage((int) $page->getKey());
    $page->forceDelete();
    DB::table('media_object_generations')->where('object_key', $key)->delete();
    $this->finishForkCleanup();
});

it('X7 staging deletion in flight fails the save, retry succeeds', function () {
    $page = $this->makePageWithTranslation();
    $staging = SpyMediaGateway::stagingMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock($staging)]);

    $deleter = function () use ($staging): string {
        DB::transaction(function () use ($staging): void {
            DB::select('SELECT id FROM media_media WHERE id = ? FOR UPDATE', [$staging]);
            DB::table('media_media')->where('id', $staging)->delete();
            usleep(1200000);
        });

        return 'deleted';
    };
    $saver = function () use ($page, $staging): string {
        usleep(300000);

        return $this->saveOutcomeFor((int) $page->getKey(), [$this->heroBlock($staging)], 1)();
    };

    $outcomes = $this->forkChildren([$deleter, $saver]);

    expect($outcomes[0])->toBe('deleted')
        ->and($outcomes[1])->toBe('base:builder.layout.media_missing');

    $retry = $this->saveOutcomeFor((int) $page->getKey(), [$this->heroBlock($staging)], 1)();
    expect($retry)->toBe('ok rev 2');

    $this->cleanupLayoutsForPage((int) $page->getKey());
    $page->forceDelete();
    $this->finishForkCleanup();
});

it('X13 overlapping generation and row media save without deadlock', function () {
    $pageA = $this->makePageWithTranslation();
    $pageB = $this->makePageWithTranslation();
    $gen1 = SpyMediaGateway::generationMedia();
    $gen2 = SpyMediaGateway::generationMedia();
    $staging = SpyMediaGateway::stagingMedia();
    $this->saveLayoutDirect((int) $pageA->getKey(), 'en', [$this->heroBlock($gen1)]);
    $this->saveLayoutDirect((int) $pageB->getKey(), 'en', [$this->heroBlock($gen2)]);

    $outcomes = $this->forkChildren([
        $this->saveOutcomeFor((int) $pageA->getKey(), [
            $this->heroBlock($gen1, 'a1'),
            $this->heroBlock($staging, 'a2'),
            $this->heroBlock($gen2, 'a3'),
        ], 1),
        $this->saveOutcomeFor((int) $pageB->getKey(), [
            $this->heroBlock($gen2, 'a1'),
            $this->heroBlock($staging, 'a2'),
            $this->heroBlock($gen1, 'a3'),
        ], 1),
    ]);

    expect($outcomes)->each->toStartWith('ok');

    $this->cleanupLayoutsForPage((int) $pageA->getKey());
    $this->cleanupLayoutsForPage((int) $pageB->getKey());
    $pageA->forceDelete();
    $pageB->forceDelete();
    foreach ([$gen1, $gen2] as $mediaId) {
        $path = DB::table('media_media')->where('id', $mediaId)->value('path');
        if ($path !== null) {
            DB::table('media_object_generations')->where('object_key', $path)->delete();
        }
        DB::table('media_media')->where('id', $mediaId)->delete();
    }
    DB::table('media_media')->where('id', $staging)->delete();
    $this->finishForkCleanup();
});

it('X11 publication waits for the media row lock, then succeeds', function () {
    $page = $this->makePageWithTranslation();
    $fixture = $this->stagingPublicationFixture();
    $mediaId = $fixture['mediaId'];

    $saver = function () use ($page, $mediaId): string {
        try {
            DB::transaction(function () use ($page, $mediaId): void {
                Media::query()->lockForUpdate()->findOrFail($mediaId);
                usleep(1200000);
                app(LayoutGatewayInterface::class)->save(
                    LayoutTarget::pageLanguage((int) $page->getKey(), 2),
                    LayoutDocument::fromJson((string) json_encode([
                        'version' => 1,
                        'blocks' => [['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $mediaId, 'alt' => 'a']]]],
                    ])),
                    0
                );
            });

            return 'ok';
        } catch (Throwable $e) {
            return 'error '.get_class($e).': '.$e->getMessage();
        }
    };
    $publisher = function () use ($fixture): string {
        usleep(300000);
        $done = app(MediaPublicationProcessor::class)->processEntry($fixture['entryId']);

        return $done ? 'published' : 'failed';
    };

    $outcomes = $this->forkChildren([$saver, $publisher]);

    expect($outcomes[0])->toBe('ok')
        ->and($outcomes[1])->toBe('published');

    $media = Media::query()->findOrFail($mediaId);
    expect($media->{ MediaSchema::PATH})->toBe($fixture['finalKey'])
        ->and(app(MediaGatewayInterface::class)->mediaLockKinds([$mediaId]))->toBe([$mediaId => 'generation']);

    $this->cleanupLayoutsForPage((int) $page->getKey());
    $page->forceDelete();
    DB::table('media_media_outbox')->where('id', $fixture['entryId'])->delete();
    DB::table('media_object_generations')->where('object_key', $fixture['finalKey'])->delete();
    Media::query()->find($mediaId)?->forceDelete();
    $this->finishForkCleanup();
});

it('X12 publication between kind read and lock still saves on the row lock', function () {
    $page = $this->makePageWithTranslation();
    $fixture = $this->stagingPublicationFixture();
    $mediaId = $fixture['mediaId'];
    $ready = sys_get_temp_dir().'/builder-x12-ready-'.uniqid('', true);
    $done = sys_get_temp_dir().'/builder-x12-done-'.uniqid('', true);

    $saver = function () use ($page, $mediaId, $ready, $done): string {
        try {
            DB::beginTransaction();
            $kinds = app(MediaGatewayInterface::class)->mediaLockKinds([$mediaId]);
            file_put_contents($ready, '1');
            for ($i = 0; $i < 100 && ! file_exists($done); $i++) {
                usleep(100000);
            }
            $saved = null;
            app(MediaGatewayInterface::class)->withReferenceRowLock($mediaId, function () use ($page, $mediaId, &$saved): void {
                $saved = app(LayoutGatewayInterface::class)->save(
                    LayoutTarget::pageLanguage((int) $page->getKey(), 2),
                    LayoutDocument::fromJson((string) json_encode([
                        'version' => 1,
                        'blocks' => [['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $mediaId, 'alt' => 'a']]]],
                    ])),
                    0
                );
            });
            DB::commit();

            return 'ok:'.($kinds[$mediaId] ?? 'none').':rev'.$saved->revision;
        } catch (Throwable $e) {
            if (DB::transactionLevel() > 0) {
                DB::rollBack();
            }

            return 'error '.get_class($e).': '.$e->getMessage();
        }
    };
    $publisher = function () use ($fixture, $ready, $done): string {
        for ($i = 0; $i < 100 && ! file_exists($ready); $i++) {
            usleep(100000);
        }
        $published = app(MediaPublicationProcessor::class)->processEntry($fixture['entryId']);
        file_put_contents($done, '1');

        return $published ? 'published' : 'failed';
    };

    $outcomes = $this->forkChildren([$saver, $publisher]);

    expect($outcomes[0])->toBe('ok:row:rev1')
        ->and($outcomes[1])->toBe('published');

    // A deletion started now takes the generation row, then the media
    // row, in that order — and completes.
    $deleted = app(MediaDeletionCoordinator::class)->requestDeletion($mediaId);
    expect($deleted)->toBeTrue();

    @unlink($ready);
    @unlink($done);
    $this->cleanupLayoutsForPage((int) $page->getKey());
    $page->forceDelete();
    DB::table('media_media_outbox')->where('id', $fixture['entryId'])->delete();
    DB::table('media_object_generations')->where('object_key', $fixture['finalKey'])->delete();
    $this->finishForkCleanup();
});
