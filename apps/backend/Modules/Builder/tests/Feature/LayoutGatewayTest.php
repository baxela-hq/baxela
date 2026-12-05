<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Catalog\Models\Category;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwner;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\Layout\Exceptions\LayoutConflictException;
use Modules\Core\Support\Layout\Exceptions\LayoutTransactionRequiredException;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('saves, finds, conflicts, deletes and lists media references', function () {
    $gateway = app(LayoutGatewayInterface::class);
    $target = LayoutTarget::pageLanguage(12, 2);
    $document = LayoutDocument::fromJson('{"version":1,"blocks":[{"id":"h1","type":"hero","schemaVersion":1,"props":{"heading":"Hi","image":{"media_id":412,"alt":"a"}}}]}');

    $saved = DB::transaction(fn () => $gateway->save($target, $document, 0));
    expect($saved->revision)->toBe(1)
        ->and($gateway->find($target)->blocks()[0]->type)->toBe('hero')
        ->and($gateway->mediaReferences(LayoutOwner::page(12)))->toBe([412]);

    expect(function () use ($gateway, $target, $document): void {
        DB::transaction(fn () => $gateway->save($target, $document, 0));
    })->toThrow(LayoutConflictException::class);

    try {
        DB::transaction(fn () => $gateway->save($target, $document, 0));
        $this->fail('expected conflict');
    } catch (LayoutConflictException $e) {
        expect($e->httpStatus)->toBe(409)
            ->and($e->meta['revision'])->toBe(1);
    }

    DB::transaction(function () use ($gateway, $target): void {
        $gateway->delete($target);
        $gateway->delete($target);
    });
    expect($gateway->find($target))->toBeNull();

    DB::transaction(fn () => $gateway->save($target, $document, 0));
    DB::transaction(fn () => $gateway->deleteAll(LayoutOwner::page(12)));
    expect($gateway->find($target))->toBeNull();
});

it('refuses writes outside a transaction', function () {
    $gateway = app(LayoutGatewayInterface::class);
    $target = LayoutTarget::template(3);
    $document = LayoutDocument::fromJson('{"version":1,"blocks":[]}');

    // RefreshDatabase wraps the test in a transaction; commit it so
    // the guard sees level 0, then reopen for the teardown rollback.
    DB::commit();
    try {
        expect(fn () => $gateway->save($target, $document, 0))
            ->toThrow(LayoutTransactionRequiredException::class)
            ->and(fn () => $gateway->delete($target))
            ->toThrow(LayoutTransactionRequiredException::class);
    } finally {
        DB::beginTransaction();
    }
});

it('regenerates block ids only on copy', function () {
    $document = LayoutDocument::fromJson('{"version":1,"blocks":[{"id":"h1","type":"hero","schemaVersion":1,"props":{"heading":"Hi"}}]}');
    $copy = $document->withRegeneratedBlockIds();

    expect($copy->blocks()[0]->id)->not->toBe('h1')
        ->and($copy->blocks()[0]->props->heading)->toBe('Hi');
});

it('checks bound category existence only for new or changed bindings', function () {
    $gateway = app(LayoutGatewayInterface::class);
    $target = LayoutTarget::pageLanguage(12, 2);
    $json = fn (int $id, int $limit) => '{"version":1,"blocks":[{"id":"g1","type":"product-grid","schemaVersion":1,"props":{"products":{"provider":"catalog.products","query":{"pick":"category","category_id":'.$id.',"brand_id":null,"limit":'.$limit.'}}}}]}';

    // New binding referencing a missing category: 422.
    expect(function () use ($gateway, $target, $json): void {
        DB::transaction(fn () => $gateway->save($target, LayoutDocument::fromJson($json(424242, 8)), 0));
    })->toThrow(InvalidLayoutException::class);

    $category = Category::factory()->create();

    DB::transaction(fn () => $gateway->save($target, LayoutDocument::fromJson($json((int) $category->getKey(), 8)), 0));

    // Delete the category afterwards: the unchanged binding saves again.
    $category->forceDelete();
    DB::transaction(fn () => $gateway->save(
        $target,
        LayoutDocument::fromJson($json((int) $category->getKey(), 8)),
        1
    ));

    expect($gateway->find($target)->revision)->toBe(2);

    // A changed binding is checked again and now fails.
    expect(function () use ($gateway, $target, $json, $category): void {
        DB::transaction(fn () => $gateway->save(
            $target,
            LayoutDocument::fromJson($json((int) $category->getKey(), 12)),
            2
        ));
    })->toThrow(InvalidLayoutException::class);
});
