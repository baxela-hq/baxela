<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Bindings\BindingBudgets;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Builder\Tests\Support\WorkerLifecycle;
use Tests\TestCase;

/**
 * Connection isolation (plan §12 N1–N6): two or more requests in one
 * PHP process on one connection object, as a persistent worker would
 * give. PostgreSQL only (asserts session settings).
 */
uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function (): void {
    if (DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Connection isolation facts run on PostgreSQL only.');
    }
    TestCase::defaultLanguage();
    config(['builder.test_faults' => true]);
});

it('N1 a cancelled lookup leaves the shared connection at its defaults', function () {
    $harness = new WorkerLifecycle;
    $user = $this->superAdminUser();
    $baseline = $harness->settings();

    $response = $harness->faultRequest($user, $this->faultModeSource('slow'));
    $response->assertOk();
    expect($response->json('data.results.0.reason'))->toBe('provider_timeout')
        ->and($harness->settings())->toBe($baseline);

    $harness->connection->enableQueryLog();
    $harness->connection->flushQueryLog();
    $harness->request('GET', '/api/v1/builder/admin/blocks', [], $user)->assertOk();

    $sets = collect($harness->connection->getQueryLog())
        ->filter(fn (array $entry): bool => str_contains($entry['query'], 'SET LOCAL'))
        ->values()
        ->all();

    expect($sets)->toBe([])
        ->and($harness->settings())->toBe($baseline);
});

it('N2 a throwing provider leaves the shared connection at its defaults', function () {
    $harness = new WorkerLifecycle;
    $user = $this->superAdminUser();
    $baseline = $harness->settings();

    $response = $harness->faultRequest($user, $this->faultModeSource('error'));
    $response->assertOk();
    expect($response->json('data.results.0.reason'))->toBe('provider_error')
        ->and($harness->settings())->toBe($baseline);

    $harness->request('GET', '/api/v1/builder/admin/blocks', [], $user)->assertOk();
    expect($harness->settings())->toBe($baseline);
});

it('N3 a callback-thrown timeout leaves the shared connection at its defaults', function () {
    $harness = new WorkerLifecycle;
    $user = $this->superAdminUser();
    $baseline = $harness->settings();

    $response = $harness->faultRequest($user, $this->faultModeSource('wait-then-query'));
    $response->assertOk();
    expect($response->json('data.results.0.reason'))->toBe('provider_timeout')
        ->and($harness->settings())->toBe($baseline);

    $harness->request('GET', '/api/v1/builder/admin/blocks', [], $user)->assertOk();
    expect($harness->settings())->toBe($baseline);
});

it('N4 all four session settings survive N1–N3 patterns unchanged', function () {
    $harness = new WorkerLifecycle;
    $user = $this->superAdminUser();
    $baseline = $harness->settings();

    foreach (['slow', 'error', 'wait-then-query'] as $mode) {
        $harness->faultRequest($user, $this->faultModeSource($mode))->assertOk();
        $harness->request('GET', '/api/v1/builder/admin/blocks', [], $user)->assertOk();
        expect($harness->settings())->toBe($baseline);
    }
});

it('N5 a direct statement after a bounded provider issues no SET LOCAL', function () {
    $harness = new WorkerLifecycle;
    $user = $this->superAdminUser();

    $harness->faultRequest($user, $this->faultModeSource('slow'))->assertOk();

    $runs = 0;
    BindingBudgets::$beforeStatementProbeForTests = function () use (&$runs): void {
        $runs++;
    };
    try {
        $harness->connection->enableQueryLog();
        $harness->connection->flushQueryLog();
        $harness->connection->selectOne('select 1 as one');

        $sets = collect($harness->connection->getQueryLog())
            ->filter(fn (array $entry): bool => str_contains($entry['query'], 'SET LOCAL'))
            ->values()
            ->all();

        // The callback ran once for the direct statement and returned
        // at its first lookup: no budget, no installation.
        expect($runs)->toBe(1)
            ->and($sets)->toBe([]);
    } finally {
        BindingBudgets::$beforeStatementProbeForTests = null;
    }
});

it('N6 twenty endpoint requests register the callback once and hold no budget', function () {
    $registrations = 0;
    BindingBudgets::$installProbeForTests = function () use (&$registrations): void {
        $registrations++;
    };

    try {
        $harness = new WorkerLifecycle;
        $user = $this->superAdminUser();

        for ($i = 0; $i < 20; $i++) {
            $harness->faultRequest($user, $this->faultModeSource('fast'))->assertOk();
            expect($harness->lastRequest->attributes->has('builder.binding_budget'))->toBeFalse();
        }

        expect($registrations)->toBe(1)
            ->and(BindingBudgets::activeFor($harness->connection))->toBeNull();
    } finally {
        BindingBudgets::$installProbeForTests = null;
    }
});
