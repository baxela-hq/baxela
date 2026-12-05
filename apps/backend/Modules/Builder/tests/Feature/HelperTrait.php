<?php

namespace Modules\Builder\Tests\Feature;

use Illuminate\Support\Facades\DB;
use Modules\Auth\Models\Permission;
use Modules\Auth\Models\User;
use Modules\Auth\Schemas\GuardsEnum;
use Modules\Builder\Bindings\BindingResolver;
use Modules\Builder\Gateways\LayoutGateway;
use Modules\Builder\Layout\DocumentValidator;
use Modules\Builder\Layout\LayoutMediaReferences;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Models\ProductTranslation;
use Modules\Catalog\Models\Variant;
use Modules\Catalog\Schemas\Product\ProductStatusEnum;
use Modules\Core\Contracts\Gateways\Catalog\CatalogGatewayInterface;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Media\Models\Media;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;
use stdClass;
use Modules\Builder\Tests\Support\WorkerLifecycle;
use Modules\Core\Models\Language;
use Modules\Core\Support\Tenancy\TenantContext;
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
    public function installDelayedConnection(): \Modules\Builder\Tests\Support\DelayedPgsqlConnection
    {
        $config = \Illuminate\Support\Facades\DB::connection()->getConfig();

        if (\Illuminate\Support\Facades\DB::transactionLevel() > 0) {
            \Illuminate\Support\Facades\DB::commit();
        }

        \Illuminate\Support\Facades\DB::extend('pgsql', function (array $cfg) use ($config): \Modules\Builder\Tests\Support\DelayedPgsqlConnection {
            $dsn = 'pgsql:host='.$config['host'].';port='.$config['port'].';dbname='.$config['database'];
            $pdo = new \PDO($dsn, $config['username'], $config['password'], [
                \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
                \PDO::ATTR_EMULATE_PREPARES => false,
            ]);

            return new \Modules\Builder\Tests\Support\DelayedPgsqlConnection($pdo, $config['database'], '', $config);
        });
        \Illuminate\Support\Facades\DB::purge('pgsql');

        /** @var \Modules\Builder\Tests\Support\DelayedPgsqlConnection */
        return \Illuminate\Support\Facades\DB::connection('pgsql');
    }

    public function restoreDefaultConnection(): void
    {
        \Modules\Builder\Bindings\BindingBudgets::setClockForTests(null);
        \Modules\Builder\Bindings\BindingBudgets::$beforeStatementProbeForTests = null;
        \Modules\Builder\Bindings\BindingBudgets::$installProbeForTests = null;
        \Illuminate\Support\Facades\DB::forgetExtension('pgsql');
        \Illuminate\Support\Facades\DB::purge('pgsql');
        \Illuminate\Support\Facades\DB::beginTransaction();
    }

    public function installWaitingPdo(\Modules\Builder\Tests\Support\DelayedPgsqlConnection $connection): \Modules\Builder\Tests\Support\WaitingPgsqlPdo
    {
        $config = $connection->getConfig();
        $dsn = 'pgsql:host='.$config['host'].';port='.$config['port'].';dbname='.$config['database'];
        $pdo = new \Modules\Builder\Tests\Support\WaitingPgsqlPdo(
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
            \Illuminate\Support\Facades\DB::statement('SELECT pg_sleep(?)', [$seconds]);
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

        $harness = new WorkerLifecycle();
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
            "SELECT pid, state FROM pg_stat_activity WHERE datname = current_database() AND pid <> ?",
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
    $harness = new WorkerLifecycle();
    $baseline = $harness->settings();
    $user = User::factory()->superAdmin()->create();
    $userId = (int) $user->getKey();

    // Commit so the forked child (fresh connection) sees the fixtures.
    DB::commit();

    [$exitCode, $backendPid] = $this->forkWorkerFaultChild($mode, $userId);
    $assertExit($exitCode);

    $this->assertNoIdleWorkerSessions($backendPid);

    $fresh = new WorkerLifecycle();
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
