<?php

namespace Modules\Content\Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Modules\Auth\Models\User;
use Modules\Builder\Gateways\LayoutGateway;
use Modules\Builder\Layout\DocumentValidator;
use Modules\Content\Actions\Admin\Page\SavePageLayoutAction;
use Modules\Content\Models\Page;
use Modules\Content\Tests\Support\SpyMediaGateway;
use Modules\Core\Contracts\Gateways\Catalog\CatalogGatewayInterface;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwner;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Exceptions\BaseException;
use Modules\Core\Models\Language;
use Modules\Core\Support\Layout\Exceptions\LayoutConflictException;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Media\Models\Media;
use Modules\Media\Support\MediaObjectKey;
use stdClass;
use Tests\TestCase;

trait HelperTrait
{
    public function baseUrl(string $endpoint): string
    {
        return 'api/v1/content'.$endpoint;
    }

    public function putLayout(int $pageId, array $blocks, int $revision): mixed
    {
        return $this->putJson(
            $this->baseUrl($this->layoutUrl($pageId)),
            ['revision' => $revision, 'layout' => $this->documentPayload($blocks)]
        );
    }

    /**
     * Fork workers against committed fixtures (PostgreSQL concurrency
     * tests, plan §12 X): commits the RefreshDatabase transaction,
     * forks, each child purges its connection, and reopens a
     * transaction for teardown. The caller cleans committed rows up
     * before the test ends.
     *
     * @param  array<int, callable(): string>  $works
     * @return array<int, string>
     */
    public function forkChildren(array $works): array
    {
        DB::commit();
        $pids = [];
        $files = [];
        foreach ($works as $i => $work) {
            $files[$i] = (string) tempnam(sys_get_temp_dir(), 'builder-fork-');
            $pid = pcntl_fork();
            if ($pid === 0) {
                DB::purge('pgsql');
                app(TenantContext::class)->forTenant(1);
                try {
                    $outcome = $work();
                } catch (Throwable $e) {
                    $outcome = 'error '.get_class($e).': '.$e->getMessage();
                }
                file_put_contents($files[$i], $outcome);
                exit(0);
            }
            $pids[] = $pid;
        }
        foreach ($pids as $pid) {
            pcntl_waitpid($pid, $status);
        }
        $outcomes = [];
        foreach ($files as $i => $file) {
            $outcomes[$i] = trim((string) @file_get_contents($file));
            @unlink($file);
        }
        DB::beginTransaction();

        return $outcomes;
    }

    /** @return callable(): string */
    public function saveOutcomeFor(int $pageId, array $blocks, int $revision): callable
    {
        return function () use ($pageId, $blocks, $revision): string {
            try {
                $document = LayoutDocument::fromJson((string) json_encode(['version' => 1, 'blocks' => $blocks]));
                $result = app(SavePageLayoutAction::class)->handle($pageId, 'en', $document, $revision);

                return 'ok rev '.$result['revision'];
            } catch (LayoutConflictException) {
                return 'conflict';
            } catch (BaseException $e) {
                return 'base:'.$e->code;
            } catch (Throwable $e) {
                return 'error '.get_class($e).': '.$e->getMessage();
            }
        };
    }

    public function cleanupLayoutsForPage(int $pageId): void
    {
        DB::transaction(fn () => app(LayoutGatewayInterface::class)->deleteAll(LayoutOwner::page($pageId)));
    }

    public function contentProbeGateway(): LayoutGateway
    {
        $probe = json_decode((string) file_get_contents(base_path('../../contracts/fixtures/documents/manifests/identity-probe.json')), true, 512, JSON_THROW_ON_ERROR);
        $validator = app(DocumentValidator::class)->withExtraManifests(['identity-probe' => $probe]);
        $refs = app(LayoutMediaReferences::class)->withManifests(['identity-probe' => $probe]);

        return new LayoutGateway(
            $validator,
            $refs,
            app(CatalogGatewayInterface::class),
            app(ContentGatewayInterface::class),
        );
    }

    public function contentProbeMediaReferences(): LayoutMediaReferences
    {
        $probe = json_decode((string) file_get_contents(base_path('../../contracts/fixtures/documents/manifests/identity-probe.json')), true, 512, JSON_THROW_ON_ERROR);

        return app(LayoutMediaReferences::class)->withManifests(['identity-probe' => $probe]);
    }

    /** Recursive type+order identity for decoded JSON trees. */
    public function assertJsonIdentical(mixed $expected, mixed $actual): void
    {
        if ($expected instanceof stdClass || $actual instanceof stdClass) {
            expect($actual)->toBeInstanceOf(stdClass::class);
            expect(array_keys(get_object_vars($actual)))->toBe(array_keys(get_object_vars($expected)));
            foreach (get_object_vars($expected) as $key => $value) {
                $this->assertJsonIdentical($value, get_object_vars($actual)[$key]);
            }

            return;
        }
        if (is_array($expected) || is_array($actual)) {
            expect($actual)->toBeArray();
            expect(array_is_list($actual))->toBeTrue();
            expect(count($actual))->toBe(count($expected));
            foreach ($expected as $i => $value) {
                $this->assertJsonIdentical($value, $actual[$i]);
            }

            return;
        }
        expect(gettype($actual))->toBe(gettype($expected));
        expect($actual)->toBe($expected);
    }

    /** @return array{mediaId: int, entryId: int, finalKey: string, stagingPath: string} */
    public function stagingPublicationFixture(): array
    {
        Storage::fake('public');
        $contents = 'fixture-bytes-'.uniqid('', true);
        $hash = hash('sha256', $contents);
        $stagingPath = '.staging/media/'.(string) Str::uuid().'.png';
        Storage::disk('public')->put($stagingPath, $contents);
        $finalKey = MediaObjectKey::build(1, $hash, 'png');
        $media = Media::factory()->create([
            'path' => $stagingPath,
            'extension' => 'png',
            'user_id' => auth()->id() ?? 1,
        ]);
        $entryId = (int) DB::table('media_media_outbox')->insertGetId([
            'tenant_id' => 1,
            'media_id' => $media->getKey(),
            'expected_hash' => $hash,
            'staging_path' => $stagingPath,
            'final_key' => $finalKey,
            'status' => 'pending',
            'claim_epoch' => 0,
            'attempts' => 0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return ['mediaId' => (int) $media->getKey(), 'entryId' => $entryId, 'finalKey' => $finalKey, 'stagingPath' => $stagingPath];
    }

    /**
     * Finish a forked test: delete the rows the fork commit made
     * durable (languages, the acting user), then commit so teardown
     * rollback cannot resurrect them, and reopen for teardown.
     */
    public function finishForkCleanup(): void
    {
        Language::query()->whereIn('code', ['en', 'fa'])->delete();
        $userId = $this->forkActorUserId ?? null;
        if ($userId !== null) {
            User::query()->whereKey($userId)->forceDelete();
        }
        DB::commit();
        DB::beginTransaction();
    }

    public function layoutUrl(int $pageId, string $language = 'en'): string
    {
        return '/admin/pages/'.$pageId.'/layouts/'.$language;
    }

    public function superAdminUser(): User
    {
        return User::factory()->superAdmin()->create();
    }

    /**
     * Export through the module's own data endpoint and return the
     * decoded envelope.
     *
     * @return array<string, mixed>
     */
    /** A published page with an en translation (and fa when asked). */
    public function makePageWithTranslation(bool $withFa = false): Page
    {
        $en = TestCase::defaultLanguage();
        $page = Page::factory()->create(['status' => 'published']);
        $page->translations()->create([
            'language_id' => $en->getKey(),
            'title' => 'Landing',
            'slug' => 'landing-'.$page->getKey(),
            'content' => 'Body',
            'description' => null,
        ]);
        if ($withFa) {
            $fa = Language::query()->firstOrCreate(
                ['code' => 'fa'],
                ['locale' => 'fa', 'name' => 'Persian', 'code3' => 'fas', 'is_default' => false, 'is_active' => true]
            );
            $page->translations()->create([
                'language_id' => $fa->getKey(),
                'title' => 'Landing fa',
                'slug' => 'landing-fa-'.$page->getKey(),
                'content' => 'Body fa',
                'description' => null,
            ]);
        }

        return $page;
    }

    /** @return array<string, mixed> a hero block array with an optional image */
    public function heroBlock(int $mediaId = 0, string $id = 'h1'): array
    {
        $props = ['heading' => 'Hi'];
        if ($mediaId > 0) {
            $props['image'] = ['media_id' => $mediaId, 'alt' => 'a'];
        }

        return ['id' => $id, 'type' => 'hero', 'schemaVersion' => 1, 'props' => $props];
    }

    /** @return array<string, mixed> */
    public function documentPayload(array $blocks): array
    {
        return ['version' => 1, 'blocks' => $blocks];
    }

    /** Save a layout straight through the gateway (bypasses media rules). */
    public function saveLayoutDirect(int $pageId, string $languageCode, array $blocks, int $expectedRevision = 0): void
    {
        $languageId = (int) Language::query()->where('code', $languageCode)->value('id');
        $document = LayoutDocument::fromJson((string) json_encode($this->documentPayload($blocks)));
        DB::transaction(fn () => app(LayoutGatewayInterface::class)->save(
            LayoutTarget::pageLanguage($pageId, $languageId),
            $document,
            $expectedRevision
        ));
    }

    public function bindSpyMedia(): SpyMediaGateway
    {
        $spy = new SpyMediaGateway(app(MediaGatewayInterface::class));
        $this->app->instance(MediaGatewayInterface::class, $spy);

        return $spy;
    }

    /**
     * Export through the module's own data endpoint and return the
     * decoded envelope.
     *
     * @return array<string, mixed>
     */
    public function exportedContentDataFile(): array
    {
        return json_decode(
            $this->getJson($this->baseUrl('/admin/data/export'))->assertOk()->streamedContent(),
            true
        );
    }
}
