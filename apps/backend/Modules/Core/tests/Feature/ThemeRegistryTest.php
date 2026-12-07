<?php

use Modules\Core\Support\Themes\ThemeRegistry;

// Self-contained: reads the generated projection and the canonical
// contract — no booted application beyond the module's Pest setup, no
// database.

it('matches the canonical contracts/themes.json', function () {
    $canonical = json_decode(
        (string) file_get_contents(__DIR__.'/../../../../../../contracts/themes.json'),
        true,
        512,
        JSON_THROW_ON_ERROR,
    )['themes'];

    $projected = array_values(ThemeRegistry::all());

    expect($projected)->toBe($canonical);
});

it('answers membership and block-theme queries', function () {
    expect(ThemeRegistry::has('default'))->toBeTrue()
        ->and(ThemeRegistry::has('bazaar'))->toBeTrue()
        ->and(ThemeRegistry::has('midnight'))->toBeFalse()
        ->and(ThemeRegistry::isBlockTheme('bazaar'))->toBeTrue()
        ->and(ThemeRegistry::isBlockTheme('default'))->toBeFalse()
        ->and(ThemeRegistry::isBlockTheme('unknown'))->toBeFalse()
        ->and(ThemeRegistry::values())->toBeArray();
});
