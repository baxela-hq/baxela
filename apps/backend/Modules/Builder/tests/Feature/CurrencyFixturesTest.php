<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Core\Support\Money;

/**
 * Pest side of the currency parity fixtures (plan §3.7, M1-M18):
 * Money::convert against the shared fixture file.
 */
uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('converts the currency fixtures exactly', function (mixed $case) {
    if (! extension_loaded('bcmath')) {
        // Money::convert falls back to bcmath past int64 (M15/M18);
        // the dev container and CI carry the extension.
        $minor = (float) $case->amount * 100;
        $rateMinor = (float) $case->rate * 100000000;
        if ($minor * $rateMinor > PHP_INT_MAX / 100) {
            $this->markTestSkipped('bcmath unavailable on this host.');
        }
    }
    $minor = Money::convert(
        Money::fromDecimal($case->amount),
        $case->rate,
        2,
        (int) $case->decimalPlaces
    );

    expect($minor)->toBe((int) $case->minor);
})->with(function () {
    $cases = json_decode((string) file_get_contents(__DIR__.'/../../../../../../contracts/fixtures/currency.json'), false, 512, JSON_THROW_ON_ERROR);
    foreach ($cases as $case) {
        yield $case->id => [$case];
    }
});

it('refuses malformed and exponent rates like the money context does', function () {
    expect(fn () => Money::convert(Money::fromDecimal('10.00'), 'abc', 2, 2))
        ->toThrow(InvalidArgumentException::class)
        ->and(fn () => Money::convert(Money::fromDecimal('10.00'), '1e1', 2, 2))
        ->toThrow(InvalidArgumentException::class);
});

it('keeps the M16 and M17 backend values beyond the JS money bound', function () {
    if (! extension_loaded('bcmath')) {
        $this->markTestSkipped('bcmath unavailable on this host.');
    }
    // M16: first amount the JS function refuses; backend still exact.
    expect(Money::convert(Money::fromDecimal('22517998136852.48'), '1.00000000', 2, 2))
        ->toBe(2251799813685248);

    // M17: nine decimal places refused by the JS function, computed here.
    expect(Money::convert(Money::fromDecimal('10.00'), '1.00000000', 2, 9))
        ->toBe(10000000000);
});
