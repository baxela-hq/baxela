<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Bindings\BindingBudget;
use Modules\Builder\Bindings\BindingBudgets;
use Modules\Builder\Tests\Feature\HelperTrait;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function (): void {
    TestCase::defaultLanguage();
});

it('E6 isolates a throwing provider as provider_error with a 200-shaped result', function () {
    $resolver = $this->stubBindingResolver([
        'test.stub' => fn () => throw new RuntimeException('boom'),
    ]);

    $results = $resolver->resolve([$this->stubBindingSource()], 'en', BindingBudgets::nowMs());

    expect($results[0]['status'])->toBe('unavailable')
        ->and($results[0]['reason'])->toBe('provider_error');
});

it('E8 de-duplicates identical sources into one provider call', function () {
    $calls = 0;
    $resolver = $this->stubBindingResolver([
        'test.stub' => function () use (&$calls): array {
            $calls++;

            return [['id' => 1]];
        },
    ]);

    $results = $resolver->resolve([$this->stubBindingSource(), $this->stubBindingSource()], 'en', BindingBudgets::nowMs());

    expect($calls)->toBe(1)->and($results)->toHaveCount(1);
});

it('E9 discards a late SQLite result as provider_timeout (soft path)', function () {
    config(['builder.bindings.provider_timeout_ms' => 200]);
    $resolver = $this->stubBindingResolver([
        'test.stub' => function (): array {
            usleep(400000);

            return [['id' => 1]];
        },
    ]);

    $results = $resolver->resolve([$this->stubBindingSource()], 'en', BindingBudgets::nowMs());

    expect($results[0]['reason'])->toBe('provider_timeout');
});

it('E3 throws before the next statement once the budget is spent', function () {
    config(['builder.bindings.provider_timeout_ms' => 60]);
    $reachedSecondQuery = false;
    $resolver = $this->stubBindingResolver([
        'test.stub' => function () use (&$reachedSecondQuery): array {
            DB::selectOne('select 1 as one');
            usleep(120000);
            DB::selectOne('select 1 as one');
            $reachedSecondQuery = true;

            return [['id' => 1]];
        },
    ]);

    $results = $resolver->resolve([$this->stubBindingSource()], 'en', BindingBudgets::nowMs());

    expect($results[0]['reason'])->toBe('provider_timeout')
        ->and($reachedSecondQuery)->toBeFalse();
});

it('E7 runs provider queries inside the resolver transaction', function () {
    $levels = [];
    $resolver = $this->stubBindingResolver([
        'test.stub' => function () use (&$levels): array {
            $levels[] = DB::transactionLevel();
            DB::selectOne('select 1 as one');
            $levels[] = DB::transactionLevel();

            return [['id' => 1]];
        },
    ]);

    $resolver->resolve([$this->stubBindingSource()], 'en', BindingBudgets::nowMs());

    expect($levels[0])->toBeGreaterThan(0)->and($levels[1])->toBe($levels[0]);
});

it('W8 ignores an expired budget and removes it on sight', function () {
    $request = Request::create('/x');
    app()->instance('request', $request);

    $connection = DB::connection();
    BindingBudgets::installOnce($connection);
    BindingBudgets::activate($connection, new BindingBudget(BindingBudgets::nowMs() - 20000));

    expect(BindingBudgets::activeFor($connection))->toBeNull()
        ->and($request->attributes->has('builder.binding_budget'))->toBeFalse();
});

it('W9 refuses a second activation and tolerates empty deactivate/sweep', function () {
    $request = Request::create('/x');
    app()->instance('request', $request);

    $connection = DB::connection();
    $budget = new BindingBudget(BindingBudgets::nowMs() + 1000);

    BindingBudgets::activate($connection, $budget);

    expect(fn () => BindingBudgets::activate($connection, $budget))
        ->toThrow(LogicException::class);

    BindingBudgets::deactivate();
    BindingBudgets::deactivate();
    BindingBudgets::sweep();
    BindingBudgets::sweep();

    expect($request->attributes->has('builder.binding_budget'))->toBeFalse();
});

it('marks sources after the deadline as deadline_exceeded without a transaction', function () {
    $resolver = $this->stubBindingResolver([
        'test.stub' => fn (): array => [['id' => 1]],
    ]);

    $started = BindingBudgets::nowMs() - 10000;
    $results = $resolver->resolve([$this->stubBindingSource()], 'en', $started);

    expect($results[0]['reason'])->toBe('deadline_exceeded');
});
