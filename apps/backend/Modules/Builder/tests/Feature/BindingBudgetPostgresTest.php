<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Bindings\BindingBudgets;
use Modules\Builder\Bindings\BindingResolver;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Core\Models\Language;
use Tests\TestCase;

/**
 * PostgreSQL budget facts (plan §12 E1, E4, E5): several slow
 * statements inside one provider are bounded by the aggregate
 * budget, two SET LOCAL precede each, and the session default is
 * restored afterwards.
 */
uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function (): void {
    if (DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Budget statement facts run on PostgreSQL only.');
    }
    TestCase::defaultLanguage();
    $this->app->instance('builder.binding_handlers', [
        'test.stub' => function (array $query): array {
            $count = (int) ($query['statements'] ?? 6);
            $sleep = (float) ($query['sleep'] ?? 0.5);
            for ($i = 0; $i < $count; $i++) {
                DB::statement('SELECT pg_sleep(?)', [$sleep]);
            }

            return [['id' => 1]];
        },
    ]);
});

it('E1 bounds several slow statements by the provider budget', function () {
    $started = microtime(true);
    $results = app(BindingResolver::class)->resolve([
        ['provider' => 'test.stub', 'query' => ['statements' => 6, 'sleep' => 0.5]],
    ], 'en', BindingBudgets::nowMs());
    $elapsedMs = (microtime(true) - $started) * 1000;

    expect($results[0]['reason'])->toBe('provider_timeout')
        ->and($elapsedMs)->toBeLessThan(2900)
        ->and($elapsedMs)->toBeGreaterThan(1000);
});

it('E4 installs exactly two SET LOCAL before each provider statement', function () {
    $statements = [];
    DB::listen(function ($query) use (&$statements): void {
        $statements[] = $query->sql;
    });

    $results = app(BindingResolver::class)->resolve([
        ['provider' => 'test.stub', 'query' => ['statements' => 4, 'sleep' => 0.01]],
    ], 'en', BindingBudgets::nowMs());

    expect($results[0]['reason'])->toBeNull();
    expect($results[0]['status'])->toBe('ready');

    $sets = array_values(array_filter($statements, fn (string $sql): bool => str_contains($sql, 'SET LOCAL')));
    expect($sets)->toHaveCount(8);
    foreach ($sets as $i => $sql) {
        if ($i % 2 === 0) {
            expect($sql)->toContain('statement_timeout = 25');
        }
    }
});

it('E5 leaves the session statement_timeout at its default afterwards', function () {
    $before = ((array) DB::selectOne('SHOW statement_timeout'))['statement_timeout'];

    app(BindingResolver::class)->resolve([
        ['provider' => 'test.stub', 'query' => ['statements' => 2, 'sleep' => 0.01]],
    ], 'en', BindingBudgets::nowMs());

    // SET LOCAL lives until the outermost transaction ends; the
    // RefreshDatabase transaction is that outer transaction here, so
    // commit it (and reopen for teardown) to observe the default.
    DB::commit();
    try {
        $after = ((array) DB::selectOne('SHOW statement_timeout'))['statement_timeout'];
        expect($after)->toBe($before);
    } finally {
        Language::query()->where('code', 'en')->delete();
        DB::commit();
        DB::beginTransaction();
    }
});
