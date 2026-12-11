<?php

use Modules\Core\Support\SitePages\SitePageRegistry;

// Self-contained: reads the generated projection and the canonical
// contract — no booted application beyond the module's Pest setup, no
// database.

it('matches the canonical contracts/site-pages.json', function () {
    $canonical = json_decode(
        (string) file_get_contents(__DIR__.'/../../../../../../contracts/site-pages.json'),
        true,
        512,
        JSON_THROW_ON_ERROR,
    )['pages'];

    $projected = array_values(SitePageRegistry::all());

    expect($projected)->toBe($canonical);
});

it('answers membership and capability queries', function () {
    expect(SitePageRegistry::has('home'))->toBeTrue()
        ->and(SitePageRegistry::has('products.list'))->toBeTrue()
        ->and(SitePageRegistry::has('products.list:top'))->toBeFalse()
        ->and(SitePageRegistry::isSemi('products.list'))->toBeTrue()
        ->and(SitePageRegistry::isSemi('blog.post'))->toBeTrue()
        ->and(SitePageRegistry::isSemi('product'))->toBeFalse()
        ->and(SitePageRegistry::isSemi('unknown'))->toBeFalse()
        ->and(SitePageRegistry::find('products.list')['zones'])->toBe(['top', 'bottom'])
        ->and(SitePageRegistry::keys())->toContain('home', 'cart', 'contact');
});
