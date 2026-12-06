<?php

namespace Modules\Builder\Tests\Feature;

use Illuminate\Support\Facades\DB;
use Modules\Auth\Models\Permission;
use Modules\Auth\Models\User;
use Modules\Auth\Schemas\GuardsEnum;
use Modules\Builder\Actions\Admin\Template\CreateTemplateAction;
use Modules\Builder\Bindings\BindingBudgets;
use Modules\Builder\Bindings\BindingResolver;
use Modules\Builder\Gateways\LayoutGateway;
use Modules\Builder\Layout\DocumentValidator;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Builder\Tests\Support\DelayedPgsqlConnection;
use Modules\Builder\Tests\Support\WaitingPgsqlPdo;
use Modules\Builder\Tests\Support\WorkerLifecycle;
use Modules\Builder\Transfer\BuilderTransfer;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Models\ProductTranslation;
use Modules\Catalog\Models\Variant;
use Modules\Catalog\Schemas\Product\ProductStatusEnum;
use Modules\Content\Models\Page;
use Modules\Content\Transfer\ContentTransfer;
use Modules\Core\Contracts\Gateways\Catalog\CatalogGatewayInterface;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Transfer\TransferStrategyEnum;
use Modules\Core\Models\Language;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Core\Support\Transfer\ModuleTransferRunner;
use Modules\Media\Models\Media;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;
use Modules\Tenant\Models\Tenant;
use stdClass;
use Tests\TestCase;

trait HelperTrait
{
    public function baseUrl(string $endpoint): string
    {
        return 'api/v1/builder'.$endpoint;
    }

    public function superAdminUser(): User
    {
        return User::factory()->superAdmin()->create();
    }

    /** A store for transfer tests (T/K series), created directly. */
    public function transferStore(string $slug): Tenant
    {
        /** @var Tenant $tenant */
        $tenant = Tenant::query()->create([
            'name' => ucfirst($slug),
            'slug' => $slug,
            'email' => $slug.'@example.test',
            'status' => 'active',
        ]);

        return $tenant;
    }

    /**
     * A media row with a forced id (T1's colliding 412): created via
     * the factory, then its id reassigned while nothing references it.
     */
    public function mediaWithForcedId(int $id): Media
    {
        $media = Media::factory()->create(['user_id' => $this->superAdminUser()->getKey()]);
        DB::table('media_media')->where('id', $media->getKey())->update(['id' => $id]);
        $media->forceFill(['id' => $id])->syncOriginal();

        return $media->refresh();
    }

    /**
     * A page with one en translation and, when $layoutJson is given,
     * a saved layout — created under the CURRENT tenant context.
     */
    public function pageWithLayoutJson(string $slug, ?string $layoutJson = null, string $title = 'Landing'): Page
    {
        $page = Page::factory()->create();
        $page->translations()->create([
            'language_id' => TestCase::defaultLanguage()->getKey(),
            'title' => $title,
            'slug' => $slug,
            'content' => null,
            'description' => null,
        ]);

        if ($layoutJson !== null) {
            $target = LayoutTarget::pageLanguage((int) $page->getKey(), (int) TestCase::defaultLanguage()->getKey());
            DB::transaction(function () use ($target, $layoutJson): void {
                app(LayoutGatewayInterface::class)->save($target, LayoutDocument::fromJson($layoutJson), 0);
            });
        }

        return $page;
    }

    /** Canonical layout JSON text for a hero referencing one medium. */
    public function heroLayoutJson(int $mediaId, string $heading = 'Sale', string $altText = 'Alt'): string
    {
        return json_encode([
            'version' => 1,
            'blocks' => [[
                'id' => 'hero1',
                'type' => 'hero',
                'schemaVersion' => 1,
                'props' => [
                    'heading' => $heading,
                    'image' => ['media_id' => $mediaId, 'alt' => $altText],
                    'align' => 'start',
                ],
            ]],
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    /**
     * A genuine signed content export under the CURRENT tenant.
     *
     * @return array<string, mixed>
     */
    public function exportContentFile(): array
    {
        return app(ModuleTransferRunner::class)->envelope(app(ContentTransfer::class), 'content');
    }

    /**
     * Import a content file under the CURRENT tenant through the runner.
     *
     * @param  array<string, mixed>  $file
     * @return array<string, mixed>
     */
    public function importContentFile(array $file, bool $dryRun = false, ?TransferStrategyEnum $strategy = null, bool $allowRawIds = false): array
    {
        return app(ModuleTransferRunner::class)->run(
            'transfer.json',
            (string) json_encode($file),
            $strategy ?? TransferStrategyEnum::UPDATE,
            $dryRun,
            'content',
            app(ContentTransfer::class),
            $allowRawIds,
        );
    }

    /** Stored layout canonical text for a page language, or null. */
    public function storedLayoutJson(Page $page, int $languageId): ?string
    {
        $document = app(LayoutGatewayInterface::class)->find(
            LayoutTarget::pageLanguage((int) $page->getKey(), $languageId),
        );

        return $document?->toJson();
    }

    /**
     * Two stores for transfer tests (T/K series): media 412 exists
     * in store A only.
     *
     * @return array{0: Tenant, 1: Tenant, 2: TenantContext}
     */
    public function transferLayoutTwoStores(): array
    {
        $a = $this->transferStore('store-a');
        $b = $this->transferStore('store-b');
        $context = app(TenantContext::class);
        $context->runForTenant((int) $a->getKey(), function (): void {
            $this->mediaWithForcedId(412);
        });

        return [$a, $b, $context];
    }

    public function storedPageBySlug(string $slug): ?Page
    {
        return Page::query()
            ->whereHas('translations', fn ($q) => $q->where('slug', $slug))
            ->first();
    }

    /**
     * A template with a saved layout under the CURRENT tenant,
     * created through the real create action.
     */
    public function makeTemplate(string $name, ?string $layoutJson, ?int $thumbnailMediaId = null, string $status = 'published'): BuilderTemplate
    {
        $document = $layoutJson !== null
            ? LayoutDocument::fromJson($layoutJson)
            : LayoutDocument::fromBlocks([], 0);

        $result = app(CreateTemplateAction::class)->handle(
            $name,
            BuilderTemplateStatusEnum::from($status),
            $thumbnailMediaId,
            $document,
        );

        return $result['template'];
    }

    /**
     * A genuine signed builder export under the CURRENT tenant.
     *
     * @return array<string, mixed>
     */
    public function exportBuilderFile(): array
    {
        return app(ModuleTransferRunner::class)->envelope(app(BuilderTransfer::class), 'builder');
    }

    /**
     * Import a builder file under the CURRENT tenant through the runner.
     *
     * @param  array<string, mixed>  $file
     * @return array<string, mixed>
     */
    public function importBuilderFile(array $file, bool $dryRun = false, ?TransferStrategyEnum $strategy = null, bool $allowRawIds = false): array
    {
        return app(ModuleTransferRunner::class)->run(
            'transfer.json',
            (string) json_encode($file),
            $strategy ?? TransferStrategyEnum::UPDATE,
            $dryRun,
            'builder',
            app(BuilderTransfer::class),
            $allowRawIds,
        );
    }

    /** Stored layout canonical text for a template, or null. */
    public function storedTemplateLayoutJson(BuilderTemplate $template): ?string
    {
        return app(LayoutGatewayInterface::class)
            ->find(LayoutTarget::template((int) $template->getKey()))
            ?->toJson();
    }

    /** Canonical layout JSON: one hero with a heading and no image. */
    public function heroHeadingLayoutJson(string $heading): string
    {
        return (string) json_encode([
            'version' => 1,
            'blocks' => [[
                'id' => 'hero1',
                'type' => 'hero',
                'schemaVersion' => 1,
                'props' => ['heading' => $heading],
            ]],
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    public function contractPath(string $relative): string
    {
        return base_path('../../contracts/'.$relative);
    }

    /** Fixture file decoded with objects kept (stdClass trees). */
    public function contractFixture(string $relative): mixed
    {
        return json_decode((string) file_get_contents($this->contractPath($relative)), false, 512, JSON_THROW_ON_ERROR);
    }

    public function identityProbeManifest(): array
    {
        return json_decode((string) file_get_contents($this->contractPath('fixtures/documents/manifests/identity-probe.json')), true, 512, JSON_THROW_ON_ERROR);
    }

    public function documentWithProbe(): DocumentValidator
    {
        $probe = $this->identityProbeManifest();

        return app(DocumentValidator::class)->withExtraManifests(['identity-probe' => $probe]);
    }

    public function mediaReferencesWithProbe(): LayoutMediaReferences
    {
        $probe = $this->identityProbeManifest();

        return app(LayoutMediaReferences::class)->withManifests(['identity-probe' => $probe]);
    }

    public function probeGateway(): LayoutGateway
    {
        return new LayoutGateway(
            $this->documentWithProbe(),
            $this->mediaReferencesWithProbe(),
            app(CatalogGatewayInterface::class),
            app(ContentGatewayInterface::class),
        );
    }

    /** @return array<string, mixed> */
    public function grantBuilderPermission(User $user, string $permission): void
    {
        $user->givePermissionTo(Permission::query()->firstOrCreate([
            'name' => $permission,
            'guard_name' => GuardsEnum::WEB->value,
        ]));
    }

    public function templatePayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Promo',
            'status' => 'published',
            'thumbnail_media_id' => null,
            'revision' => null,
            'layout' => ['version' => 1, 'blocks' => [
                ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi']],
            ]],
        ], $overrides);
    }

    public function generationMedia(): int
    {
        $path = MediaObjectKey::build(1, hash('sha256', uniqid('', true)), 'jpg');
        $media = Media::factory()->create(['path' => $path, 'user_id' => auth()->id() ?? 1]);
        app(MediaGenerationRegistry::class)->insertEligible($path);

        return (int) $media->getKey();
    }

    public function retiredMedia(): int
    {
        $path = MediaObjectKey::build(1, hash('sha256', uniqid('', true)), 'jpg');
        $media = Media::factory()->create(['path' => $path, 'user_id' => auth()->id() ?? 1]);
        $registry = app(MediaGenerationRegistry::class);
        $registry->insertEligible($path);
        $registry->retire($path);

        return (int) $media->getKey();
    }

    public function bindingProductFixture(string $slug): Product
    {
        $product = Product::factory()->create([
            'status' => ProductStatusEnum::IN_STOCK,
            'is_published' => true,
        ]);
        ProductTranslation::query()->create([
            'product_id' => $product->id,
            'language_id' => TestCase::defaultLanguage()->id,
            'title' => 'Product '.$slug,
            'slug' => $slug,
            'content' => 'Content '.$slug,
        ]);
        Variant::factory()->create([
            'product_id' => $product->id,
            'price' => '41.65',
            'compare_price' => '49.00',
            'is_default' => true,
        ]);

        return $product;
    }

    public function stubBindingResolver(array $handlers): BindingResolver
    {
        app()->instance('builder.binding_handlers', $handlers);

        return app(BindingResolver::class);
    }

    /** @return array{provider: string, query: array<string, mixed>} */
    public function stubBindingSource(array $query = ['limit' => 1]): array
    {
        return ['provider' => 'test.stub', 'query' => $query];
    }

    /**
     * Install the §12 test-double connection (DB::extend + DB::purge).
     * Commits the RefreshDatabase transaction first; callers create
     * fixtures afterwards and restore via restoreDefaultConnection().
     */
    public function installDelayedConnection(): DelayedPgsqlConnection
    {
        $config = DB::connection()->getConfig();

        if (DB::transactionLevel() > 0) {
            DB::commit();
        }

        DB::extend('pgsql', function (array $cfg) use ($config): DelayedPgsqlConnection {
            $dsn = 'pgsql:host='.$config['host'].';port='.$config['port'].';dbname='.$config['database'];
            $pdo = new \PDO($dsn, $config['username'], $config['password'], [
                \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
                \PDO::ATTR_EMULATE_PREPARES => false,
            ]);

            return new DelayedPgsqlConnection($pdo, $config['database'], '', $config);
        });
        DB::purge('pgsql');

        /** @var DelayedPgsqlConnection */
        return DB::connection('pgsql');
    }

    public function restoreDefaultConnection(): void
    {
        BindingBudgets::setClockForTests(null);
        BindingBudgets::$beforeStatementProbeForTests = null;
        BindingBudgets::$installProbeForTests = null;
        DB::forgetExtension('pgsql');
        DB::purge('pgsql');
        DB::beginTransaction();
    }

    public function installWaitingPdo(DelayedPgsqlConnection $connection): WaitingPgsqlPdo
    {
        $config = $connection->getConfig();
        $dsn = 'pgsql:host='.$config['host'].';port='.$config['port'].';dbname='.$config['database'];
        $pdo = new WaitingPgsqlPdo(
            $dsn,
            $config['username'],
            $config['password'],
            [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION, \PDO::ATTR_EMULATE_PREPARES => false]
        );
        $connection->setPdo($pdo);

        return $pdo;
    }

    public function sleepStubHandler(int $statements, float $sleep): \Closure
    {
        return function (array $query) use ($statements, $sleep): array {
            $count = (int) ($query['statements'] ?? $statements);
            $seconds = (float) ($query['sleep'] ?? $sleep);
            for ($i = 0; $i < $count; $i++) {
                DB::statement('SELECT pg_sleep(?)', [$seconds]);
            }

            return [['id' => 1]];
        };
    }

    public function stubBindingSources(int $count): array
    {
        $sources = [];
        for ($i = 0; $i < $count; $i++) {
            $sources[] = ['provider' => 'test.stub', 'query' => ['limit' => $i + 1]];
        }

        return $sources;
    }

    /** Fork a child that dies inside the fault provider; returns [exitCode, childPid]. */
    public function forkWorkerFaultChild(string $mode, int $userId): array
    {
        $pidFile = (string) tempnam(sys_get_temp_dir(), 'builder-wpid-');
        $pid = pcntl_fork();
        if ($pid === 0) {
            DB::purge('pgsql');
            app(TenantContext::class)->reset();
            app(TenantContext::class)->forTenant(1);
            $connection = DB::connection('pgsql');
            $backendPid = (int) $connection->selectOne('select pg_backend_pid() as pid')->pid;
            file_put_contents($pidFile, (string) $backendPid);

            $harness = new WorkerLifecycle;
            $user = User::query()->findOrFail($userId);
            try {
                $harness->faultRequest($user, $this->faultModeSource($mode));
            } catch (Throwable) {
                // The response may never materialize; dying is the point.
            }
            exit(0);
        }

        pcntl_waitpid($pid, $status);
        $exitCode = pcntl_wexitstatus($status);
        $backendPid = (int) trim((string) @file_get_contents($pidFile));
        @unlink($pidFile);

        return [$exitCode, $backendPid];
    }

    public function assertNoIdleWorkerSessions(int $childBackendPid): void
    {
        $deadline = microtime(true) + 5;
        $ownPid = (int) DB::selectOne('select pg_backend_pid() as pid')->pid;

        do {
            $rows = DB::select(
                'SELECT pid, state FROM pg_stat_activity WHERE datname = current_database() AND pid <> ?',
                [$ownPid]
            );
            $childGone = true;
            $idleOther = false;
            foreach ($rows as $row) {
                if ((int) $row->pid === $childBackendPid) {
                    $childGone = false;
                }
                if ($row->state === 'idle in transaction') {
                    $idleOther = true;
                }
            }
            if ($childGone && ! $idleOther) {
                return;
            }
            usleep(100000);
        } while (microtime(true) < $deadline);

        expect($childGone)->toBeTrue('child session should be gone within 5 s')
            ->and($idleOther)->toBeFalse('no other session may be idle in transaction');
    }

    /** Commit fixtures, fork a dying child, clean up committed rows. */
    public function runDyingWorkerScenario(string $mode, callable $assertExit): void
    {
        $harness = new WorkerLifecycle;
        $baseline = $harness->settings();
        $user = User::factory()->superAdmin()->create();
        $userId = (int) $user->getKey();

        // Commit so the forked child (fresh connection) sees the fixtures.
        DB::commit();

        [$exitCode, $backendPid] = $this->forkWorkerFaultChild($mode, $userId);
        $assertExit($exitCode);

        $this->assertNoIdleWorkerSessions($backendPid);

        $fresh = new WorkerLifecycle;
        expect($fresh->statementTimeout())->toBe($baseline['statement_timeout']);

        // The parent connection still shows the recorded default.
        expect($harness->statementTimeout())->toBe($baseline['statement_timeout']);

        // Clean the committed fixtures durably, then reopen for teardown.
        Language::query()->where('code', 'en')->delete();
        User::query()->whereKey($userId)->forceDelete();
        DB::commit();
        DB::beginTransaction();
    }

    public function faultModeSource(string $mode): array
    {
        return ['provider' => 'test.fault', 'query' => ['mode' => $mode]];
    }

    public function probeDocument(string $propsJson): LayoutDocument
    {
        return LayoutDocument::fromJson('{"version":1,"blocks":[{"id":"probe1","type":"identity-probe","schemaVersion":1,"props":'.$propsJson.'}]}');
    }

    /** Recursive type+order identity for decoded JSON trees (§12 assertJsonIdentical). */
    public function assertJsonIdentical(mixed $expected, mixed $actual, string $path = '$'): void
    {
        if ($expected instanceof stdClass || $actual instanceof stdClass) {
            expect($actual)->toBeInstanceOf(stdClass::class);
            expect(array_keys(get_object_vars($actual)))->toBe(array_keys(get_object_vars($expected)));
            foreach (get_object_vars($expected) as $key => $value) {
                $this->assertJsonIdentical($value, get_object_vars($actual)[$key], $path.'.'.$key);
            }

            return;
        }
        if (is_array($expected) || is_array($actual)) {
            expect($actual)->toBeArray();
            expect(array_is_list($actual))->toBeTrue();
            expect(count($actual))->toBe(count($expected));
            foreach ($expected as $i => $value) {
                $this->assertJsonIdentical($value, $actual[$i], $path.'['.$i.']');
            }

            return;
        }
        expect(gettype($actual))->toBe(gettype($expected));
        expect($actual)->toBe($expected);
    }
}
