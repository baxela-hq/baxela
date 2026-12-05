<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Auth\Models\User;
use Modules\Builder\Bindings\BindingBudgets;
use Modules\Builder\Tests\Support\WorkerLifecycle;
use Modules\Core\Models\Language;
use Modules\Core\Support\Tenancy\TenantContext;
use Tests\TestCase;

/**
 * Worker lifecycle (plan §12 W1–W7) through the WorkerLifecycle
 * harness: one connection object, kernel-driven requests. W4/W5 fork
 * a child with a fresh connection whose request dies (memory fatal /
 * exit) inside the provider transaction; these are command-line
 * process tests, not php-fpm tests (F79) — H1–H6 cover the server.
 */
uses(RefreshDatabase::class);
uses(Modules\Builder\Tests\Feature\HelperTrait::class);

beforeEach(function (): void {
    if (DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Worker lifecycle facts run on PostgreSQL only.');
    }
    TestCase::defaultLanguage();
    config(['builder.test_faults' => true]);
});

it('W1 twelve requests alternate cleanly on one connection', function () {
    $harness = new WorkerLifecycle();
    $user = $this->superAdminUser();
    $baseline = $harness->settings();
    $levelBefore = $harness->transactionLevel();

    for ($pair = 0; $pair < 6; $pair++) {
        $fault = $harness->faultRequest($user, $this->faultModeSource('slow'));
        $fault->assertOk();
        expect($fault->json('data.results.0.reason'))->toBe('provider_timeout')
            ->and($harness->lastRequest->attributes->has('builder.binding_budget'))->toBeFalse()
            ->and($harness->transactionLevel())->toBe($levelBefore)
            ->and($harness->statementTimeout())->toBe($baseline['statement_timeout']);

        $harness->connection->enableQueryLog();
        $harness->connection->flushQueryLog();
        $harness->request('GET', '/api/v1/builder/admin/blocks', [], $user)->assertOk();

        $sets = collect($harness->connection->getQueryLog())
            ->filter(fn (array $entry): bool => str_contains($entry['query'], 'SET LOCAL'))
            ->values()
            ->all();

        expect($sets)->toBe([])
            ->and($harness->lastRequest->attributes->has('builder.binding_budget'))->toBeFalse()
            ->and($harness->transactionLevel())->toBe($levelBefore)
            ->and($harness->settings())->toBe($baseline);
    }
});

it('W2 a kept-alive request A holds no budget once B runs', function () {
    $harness = new WorkerLifecycle();
    $user = $this->superAdminUser();

    $activeDuring = [];
    BindingBudgets::$beforeStatementProbeForTests = function ($conn) use (&$activeDuring): void {
        $activeDuring[] = BindingBudgets::activeFor($conn) !== null;
    };

    try {
        $harness->faultRequest($user, $this->faultModeSource('slow'))->assertOk();
        $requestA = $harness->lastRequest;
        $mark = count($activeDuring);

        $harness->request('GET', '/api/v1/builder/admin/blocks', [], $user)->assertOk();

        $duringB = array_slice($activeDuring, $mark);
        expect($duringB)->not->toContain(true)
            ->and($requestA->attributes->has('builder.binding_budget'))->toBeFalse();
    } finally {
        BindingBudgets::$beforeStatementProbeForTests = null;
    }
});

it('W3 an ordinary request succeeds after a provider exception', function () {
    $harness = new WorkerLifecycle();
    $user = $this->superAdminUser();
    $baseline = $harness->settings();
    $levelBefore = $harness->transactionLevel();

    $harness->faultRequest($user, $this->faultModeSource('error'))->assertOk();

    $harness->connection->enableQueryLog();
    $harness->connection->flushQueryLog();
    $harness->request('GET', '/api/v1/builder/admin/blocks', [], $user)->assertOk();

    $sets = collect($harness->connection->getQueryLog())
        ->filter(fn (array $entry): bool => str_contains($entry['query'], 'SET LOCAL'))
        ->values()
        ->all();

    expect($sets)->toBe([])
        ->and($harness->lastRequest->attributes->has('builder.binding_budget'))->toBeFalse()
        ->and($harness->transactionLevel())->toBe($levelBefore)
        ->and($harness->settings())->toBe($baseline);
});

it('W4 a child dying on memory leaves nothing in the database', function () {
    $this->runDyingWorkerScenario('memory', function (int $exitCode): void {
        expect($exitCode)->not->toBe(0);
    });
});

it('W5 a child exiting inside the provider leaves nothing in the database', function () {
    $this->runDyingWorkerScenario('exit', function (int $exitCode): void {
        expect($exitCode)->toBe(0);
    });
});

it('W6 a replacement connection serves ordinary requests at the session default', function () {
    $this->runDyingWorkerScenario('memory', function (int $exitCode): void {
        expect($exitCode)->not->toBe(0);
    });

    $registrations = 0;
    BindingBudgets::$installProbeForTests = function () use (&$registrations): void {
        $registrations++;
    };

    try {
        DB::purge('pgsql');
        $harness = new WorkerLifecycle();
        $user = User::factory()->superAdmin()->create();
        TestCase::defaultLanguage();

        $harness->faultRequest($user, $this->faultModeSource('fast'))->assertOk();

        expect($registrations)->toBe(1)
            ->and($harness->statementTimeout())->toBe('0');

        // Fixtures were created in autocommit on the replacement
        // connection; remove them durably and reopen for teardown.
        $user->tokens()->delete();
        $user->forceDelete();
        Language::query()->where('code', 'en')->delete();
        DB::beginTransaction();
    } finally {
        BindingBudgets::$installProbeForTests = null;
    }
});

it('W7 one callback registration per connection object across requests', function () {
    $registrations = 0;
    BindingBudgets::$installProbeForTests = function () use (&$registrations): void {
        $registrations++;
    };

    try {
        $harness = new WorkerLifecycle();
        $user = $this->superAdminUser();

        $harness->faultRequest($user, $this->faultModeSource('slow'))->assertOk();
        $harness->request('GET', '/api/v1/builder/admin/blocks', [], $user)->assertOk();
        $harness->faultRequest($user, $this->faultModeSource('error'))->assertOk();
        $harness->request('GET', '/api/v1/builder/admin/blocks', [], $user)->assertOk();

        expect($registrations)->toBe(1);

        // Commit so the replacement connection sees the same user,
        // then clean the committed fixtures durably afterwards.
        DB::commit();
        DB::purge('pgsql');
        $second = new WorkerLifecycle();
        try {
            $second->faultRequest($user, $this->faultModeSource('fast'))->assertOk();
            expect($registrations)->toBe(2);
        } finally {
            $user->tokens()->delete();
            $user->forceDelete();
            Language::query()->where('code', 'en')->delete();
            DB::commit();
            DB::beginTransaction();
        }
    } finally {
        BindingBudgets::$installProbeForTests = null;
    }
});
