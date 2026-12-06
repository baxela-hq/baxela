<?php

use Illuminate\Support\Facades\Http;

/**
 * H1-H6 (plan §12): real requests through one php-fpm worker. CI-only:
 * requires the compose override with BUILDER_TEST_FAULTS=1 and a
 * one-worker pool, a token in BUILDER_TEST_TOKEN and the store id in
 * BUILDER_TEST_TENANT_ID.
 */
beforeEach(function (): void {
    if (! env('BUILDER_TEST_FAULTS') || ! env('BUILDER_TEST_BASE_URL')) {
        $this->markTestSkipped('Requires the php-fpm CI override (BUILDER_TEST_FAULTS, BUILDER_TEST_BASE_URL).');
    }
});

it('H1-H6 keeps one worker healthy across dead binding requests', function () {
    $base = rtrim((string) env('BUILDER_TEST_BASE_URL'), '/');
    $headers = [
        'Authorization' => 'Bearer '.env('BUILDER_TEST_TOKEN'),
        'X-Tenant-Id' => (string) env('BUILDER_TEST_TENANT_ID', '1'),
        'Accept' => 'application/json',
    ];

    $first = Http::withHeaders($headers)->get($base.'/builder/admin/blocks');
    // Http client responses have no assertOk() (that is TestResponse's);
    // assert on the status directly so the test can run for real.
    expect($first->status())->toBe(200);
    $worker = $first->header('X-Test-Worker');
    expect($worker)->not->toBeEmpty();

    $faultPost = function (string $mode) use ($base, $headers): mixed {
        return Http::withHeaders($headers)->post($base.'/builder/admin/bindings/resolve', [
            'locale' => 'en',
            'sources' => [['provider' => 'test.fault', 'query' => ['mode' => $mode]]],
        ]);
    };

    // H2/H4: requests that die inside the provider transaction.
    $faultPost('memory');
    $faultPost('exit');

    // H3: the same worker answers afterwards.
    $after = Http::withHeaders($headers)->get($base.'/builder/admin/blocks');
    expect($after->status())->toBe(200);
    expect($after->header('X-Test-Worker'))->toBe($worker);

    // H6: budgets behave like a fresh worker afterwards.
    $started = microtime(true);
    $slow = $faultPost('slow');
    expect($slow->status())->toBe(200);
    expect($slow->json('data.results.0.reason'))->toBe('provider_timeout')
        ->and((microtime(true) - $started) * 1000)->toBeLessThan(2900)
        ->and($slow->header('X-Test-Worker'))->toBe($worker);
});
