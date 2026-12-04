<?php

use Modules\Core\Support\Slug;

it('slugifies latin accents but keeps non-latin scripts', function () {
    expect(Slug::slugify('Café déjà vu'))->toBe('cafe-deja-vu')
        ->and(Slug::slugify('Straße'))->toBe('strasse')
        ->and(Slug::slugify('تست محصول'))->toBe('تست-محصول')
        ->and(Slug::slugify('  --Hello--  '))->toBe('hello');
});

it('flags reserved slugs after normalization', function () {
    expect(Slug::isReserved('Checkout'))->toBeTrue()
        ->and(Slug::isReserved('checkout'))->toBeTrue()
        ->and(Slug::isReserved('check-out'))->toBeFalse();
});
