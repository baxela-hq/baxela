<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Bindings\BindingBudget;
use Modules\Builder\Bindings\BindingBudgets;
use Modules\Builder\Bindings\BindingProviderTimeout;
use Modules\Builder\Bindings\BindingResolver;
use Modules\Builder\Tests\Support\DelayedPgsqlConnection;

/**
 * Plan §12 E2 and E10–E21 on PostgreSQL 18, with the §12 test double
 * (connection subclass via DB::extend + DB::purge; Pdo\Pgsql subclass
 * via setPdo() from E17 on). Timing assertions use the plan's 300 ms
 * margin.
 */
uses(RefreshDatabase::class);
uses(Modules\Builder\Tests\Feature\HelperTrait::class);

beforeEach(function (): void {
    if (DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Budget timing facts run on PostgreSQL only.');
    }
});

it('E2 stops at the deadline boundary across four sources', function () {
    $connection = $this->installDelayedConnection();
    try {
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(3, 0.3),
        ]);

        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(4), 'en', BindingBudgets::nowMs());
        $elapsedMs = (microtime(true) - $started) * 1000;

        expect(array_column($results, 'status'))->toBe(['ready', 'ready', 'unavailable', 'unavailable'])
            ->and($results[2]['reason'])->toBe('provider_timeout')
            ->and($results[3]['reason'])->toBe('provider_timeout')
            ->and($elapsedMs)->toBeLessThan(2800)
            ->and($connection->beginCount())->toBe(4);
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E10 arithmetic of the budget under a controlled clock', function () {
    $connection = $this->installDelayedConnection();
    try {
        $now = 1000.0;
        BindingBudgets::setClockForTests(function () use (&$now): float {
            return $now;
        });

        $reachedThird = false;
        $call = 0;
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => function () use (&$now, &$reachedThird, &$call): array {
                $call++;
                DB::statement('SELECT 1');
                if ($call === 1) {
                    $now += 1000;
                    DB::statement('SELECT 1');
                    $now += 480;
                    try {
                        DB::statement('SELECT 1');
                        $reachedThird = true;
                    } catch (BindingProviderTimeout) {
                        // ≤25 ms left at the guard: never sent.
                    }
                }

                return [['id' => 1]];
            },
        ]);

        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(2), 'en', $now);

        $limits = [];
        foreach ($connection->statementSqls() as $sql) {
            if (preg_match('/statement_timeout = (\d+)/', $sql, $m) === 1 && (int) $m[1] !== 25) {
                $limits[] = (int) $m[1];
            }
        }

        expect($limits)->toBe([1475, 475, 995])
            ->and($reachedThird)->toBeFalse()
            ->and(array_column($results, 'status'))->toBe(['ready', 'ready']);
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E11 counts three callback runs per provider statement, no fourth', function () {
    $runs = 0;
    BindingBudgets::$beforeStatementProbeForTests = function () use (&$runs): void {
        $runs++;
    };
    try {
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(6, 0.5),
        ]);

        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(1), 'en', BindingBudgets::nowMs());
    } finally {
        BindingBudgets::$beforeStatementProbeForTests = null;
    }

    // Statements 1–2 complete, statement 3 is cancelled by PostgreSQL:
    // 3 statements × (1 run + 2 guard returns).
    expect($results[0]['reason'])->toBe('provider_timeout')
        ->and($runs)->toBe(9);
});

it('E12 a delayed first SET LOCAL is paid before the limit is computed', function () {
    $connection = $this->installDelayedConnection();
    try {
        $delayFirstSetLocal = function (int $ms) use ($connection): void {
            $connection->statementInterceptor = function (string $sql, int $index, int $setLocalIndex) use ($ms): ?string {
                if ($setLocalIndex === 1) {
                    usleep($ms * 1000);
                }

                return null;
            };
        };

        // Case A: 300 ms budget, guard delayed 200 ms → limit ≈75.
        config(['builder.bindings.provider_timeout_ms' => 300]);
        $delayFirstSetLocal(200);
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(1, 0.05),
        ]);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(1), 'en', BindingBudgets::nowMs());
        expect($results[0]['status'])->toBe('ready');

        $limits = [];
        foreach ($connection->statementSqls() as $sql) {
            if (preg_match('/statement_timeout = (\d+)/', $sql, $m) === 1 && (int) $m[1] !== 25) {
                $limits[] = (int) $m[1];
            }
        }
        expect($limits)->toHaveCount(1)
            ->and($limits[0])->toBeGreaterThanOrEqual(65)
            ->and($limits[0])->toBeLessThanOrEqual(85);

        // Case B: 100 ms budget, guard delayed 200 ms → never sent.
        $connection->recordedEvents = [];
        config(['builder.bindings.provider_timeout_ms' => 100]);
        $seen = 0;
        $connection->statementInterceptor = function (string $sql) use (&$seen): ?string {
            if (str_contains($sql, 'SET LOCAL')) {
                $seen++;
                if ($seen === 1) {
                    usleep(200000);
                }
            }

            return null;
        };
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(1), 'en', BindingBudgets::nowMs());

        expect($results[0]['reason'])->toBe('provider_timeout')
            ->and(collect($connection->statementSqls())->filter(fn (string $sql): bool => str_contains($sql, 'pg_sleep(?)'))->values()->all())
            ->toBe([]);
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E13 installation time is paid from the budget', function () {
    $connection = $this->installDelayedConnection();
    try {
        $connection->statementInterceptor = function (string $sql): ?string {
            if (str_contains($sql, 'SET LOCAL')) {
                usleep(100000);
            }

            return null;
        };
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(3, 0.1),
        ]);

        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve([
            ['provider' => 'test.stub', 'query' => ['statements' => 3, 'sleep' => 0.1]],
        ], 'en', BindingBudgets::nowMs());
        $elapsedThree = (microtime(true) - $started) * 1000;
        expect($results[0]['status'])->toBe('ready')
            ->and($elapsedThree)->toBeLessThan(1600);

        $results = app(BindingResolver::class)->resolve([
            ['provider' => 'test.stub', 'query' => ['statements' => 6, 'sleep' => 0.1]],
        ], 'en', BindingBudgets::nowMs());
        expect($results[0]['reason'])->toBe('provider_timeout');

        $connection->statementInterceptor = null;
        $results = app(BindingResolver::class)->resolve([
            ['provider' => 'test.stub', 'query' => ['statements' => 6, 'sleep' => 0.1]],
        ], 'en', BindingBudgets::nowMs());
        expect($results[0]['status'])->toBe('ready');
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E14 the 25 ms guard is enforced by PostgreSQL on the second SET LOCAL', function () {
    $connection = $this->installDelayedConnection();
    try {
        $connection->statementInterceptor = function (string $sql, int $index, int $setLocalIndex): ?string {
            return $setLocalIndex % 2 === 0 ? 'SELECT pg_sleep(1)' : null;
        };
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(6, 0.5),
        ]);

        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(1), 'en', BindingBudgets::nowMs());
        $elapsedMs = (microtime(true) - $started) * 1000;

        expect($results[0]['reason'])->toBe('provider_timeout')
            ->and($elapsedMs)->toBeLessThan(600)
            ->and(collect($connection->statementSqls())->filter(fn (string $sql): bool => str_contains($sql, 'pg_sleep(0.5)'))->values()->all())
            ->toBe([]);
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E15 a delayed beginTransaction is paid from the provider budget', function () {
    $connection = $this->installDelayedConnection();
    try {
        $connection->beginDelayMs = 300;
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(6, 0.5),
        ]);

        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(1), 'en', BindingBudgets::nowMs());
        $elapsedMs = (microtime(true) - $started) * 1000;

        expect($connection->recordedEvents[0]['kind'])->toBe('begin');

        $limits = [];
        foreach ($connection->statementSqls() as $sql) {
            if (preg_match('/statement_timeout = (\d+)/', $sql, $m) === 1 && (int) $m[1] !== 25) {
                $limits[] = (int) $m[1];
                break;
            }
        }
        expect($limits)->toHaveCount(1)
            ->and($limits[0])->toBeGreaterThanOrEqual(1150)
            ->and($limits[0])->toBeLessThanOrEqual(1200)
            ->and($results[0]['reason'])->toBe('provider_timeout')
            ->and($elapsedMs)->toBeLessThan(2100);
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E16 a request outlives its budget while waiting on the first guard', function () {
    $connection = $this->installDelayedConnection();
    try {
        $connection->statementInterceptor = function (string $sql, int $index, int $setLocalIndex): ?string {
            if ($setLocalIndex === 1) {
                usleep(2900000);
            }

            return null;
        };
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(6, 0.5),
        ]);

        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(2), 'en', BindingBudgets::nowMs());
        $elapsedMs = (microtime(true) - $started) * 1000;

        $sets = collect($connection->statementSqls())->filter(fn (string $sql): bool => str_contains($sql, 'SET LOCAL'))->values()->all();

        expect($results[0]['reason'])->toBe('provider_timeout')
            ->and($results[1]['reason'])->toBe('deadline_exceeded')
            ->and($sets)->toHaveCount(1)
            ->and($elapsedMs)->toBeGreaterThan(2400)
            ->and($elapsedMs)->toBeLessThan(3400)
            ->and($connection->beginCount())->toBe(1);
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E17 the commit waits outside the budget and the callback never runs for it', function () {
    $connection = $this->installDelayedConnection();
    try {
        $pdo = $this->installWaitingPdo($connection);
        $pdo->commitDelayMs = 200;

        $runs = 0;
        BindingBudgets::$beforeStatementProbeForTests = function () use (&$runs): void {
            $runs++;
        };

        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(1, 0.01),
        ]);

        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(1), 'en', BindingBudgets::nowMs());
        $elapsedMs = (microtime(true) - $started) * 1000;

        expect($results[0]['status'])->toBe('ready')
            ->and($runs)->toBe(3)
            ->and($pdo->commitCount())->toBe(1)
            ->and($elapsedMs)->toBeGreaterThan(150)
            ->and($elapsedMs)->toBeLessThan(700)
            ->and($connection->statementSqls())->toHaveCount(3);
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E18 twelve sources: twelve transactions, 60 recorded round trips', function () {
    $connection = $this->installDelayedConnection();
    try {
        $pdo = $this->installWaitingPdo($connection);
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => function (): array {
                DB::statement('SELECT 1');

                return [['id' => 1]];
            },
        ]);

        // Ignore anything recorded while installing the doubles.
        $connection->recordedEvents = [];
        $pdo->events = [];

        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(12), 'en', BindingBudgets::nowMs());
        $elapsedMs = (microtime(true) - $started) * 1000;

        expect(array_column($results, 'status'))->toBe(array_fill(0, 12, 'ready'))
            ->and($connection->beginCount())->toBe(12)
            ->and($pdo->commitCount())->toBe(12)
            ->and($pdo->rollBackCount())->toBe(0)
            ->and($elapsedMs)->toBeLessThan(2500);

        $sqls = $connection->statementSqls();
        expect($sqls)->toHaveCount(36);
        for ($i = 0; $i < 12; $i++) {
            expect($sqls[$i * 3])->toContain('statement_timeout = 25')
                ->and($sqls[$i * 3 + 1])->toContain('statement_timeout = ')
                ->and($sqls[$i * 3 + 2])->toBe('SELECT 1');
        }
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E19 twelve sources with 100 ms round trips end by deadline plus two', function () {
    $connection = $this->installDelayedConnection();
    try {
        $pdo = $this->installWaitingPdo($connection);
        $connection->beginDelayMs = 100;
        $pdo->commitDelayMs = 100;
        $pdo->rollBackDelayMs = 100;
        $connection->statementInterceptor = function (string $sql, int $index, int $setLocalIndex): ?string {
            if ($setLocalIndex % 2 === 1) {
                usleep(100000);
            }

            return null;
        };
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(1, 0.16),
        ]);

        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(12), 'en', BindingBudgets::nowMs());
        $elapsedMs = (microtime(true) - $started) * 1000;

        expect(array_column($results, 'status'))->toBe([
            'ready', 'ready', 'ready', 'ready', 'ready',
            'unavailable',
            'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable',
        ])->and($results[5]['reason'])->toBe('provider_timeout')
            ->and(array_column(array_slice($results, 6), 'reason'))->toBe(array_fill(0, 6, 'deadline_exceeded'))
            ->and($connection->beginCount())->toBe(6)
            ->and($elapsedMs)->toBeLessThan(2800);
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E20 a later guard inherits the previous statement duration afresh', function () {
    $connection = $this->installDelayedConnection();
    try {
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(6, 0.7),
        ]);

        // Case A: guard replacement sleeps 1 s — survives on stmt1's limit.
        $targetSetLocal = 3;
        $connection->statementInterceptor = function (string $sql, int $index, int $setLocalIndex) use (&$targetSetLocal): ?string {
            return $setLocalIndex === $targetSetLocal ? 'SELECT pg_sleep(1)' : null;
        };
        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(1), 'en', BindingBudgets::nowMs());
        $elapsedA = (microtime(true) - $started) * 1000;

        expect($results[0]['reason'])->toBe('provider_timeout')
            ->and($elapsedA)->toBeGreaterThan(1400)
            ->and($elapsedA)->toBeLessThan(2000);

        // Case B: guard replacement sleeps 2 s — cancelled by stmt1's limit.
        $targetSetLocal = $connection->setLocalCallCount() + 3;
        $connection->recordedEvents = [];
        $connection->statementInterceptor = function (string $sql, int $index, int $setLocalIndex) use (&$targetSetLocal): ?string {
            return $setLocalIndex === $targetSetLocal ? 'SELECT pg_sleep(2)' : null;
        };
        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(1), 'en', BindingBudgets::nowMs());
        $elapsedB = (microtime(true) - $started) * 1000;

        expect($results[0]['reason'])->toBe('provider_timeout')
            ->and($elapsedB)->toBeGreaterThan(1800)
            ->and($elapsedB)->toBeLessThan(2600);
    } finally {
        $this->restoreDefaultConnection();
    }
});

it('E21 a new transaction starts at the session default for its first guard', function () {
    $connection = $this->installDelayedConnection();
    try {
        $connection->statementInterceptor = function (string $sql, int $index, int $setLocalIndex): ?string {
            return $setLocalIndex === 3 ? 'SELECT pg_sleep(1)' : null;
        };
        $this->app->instance('builder.binding_handlers', [
            'test.stub' => $this->sleepStubHandler(1, 0.1),
        ]);

        $started = microtime(true);
        $results = app(BindingResolver::class)->resolve($this->stubBindingSources(2), 'en', BindingBudgets::nowMs());
        $elapsedMs = (microtime(true) - $started) * 1000;

        expect(array_column($results, 'status'))->toBe(['ready', 'ready'])
            ->and($elapsedMs)->toBeGreaterThan(1050)
            ->and($elapsedMs)->toBeLessThan(1800);
    } finally {
        $this->restoreDefaultConnection();
    }
});
