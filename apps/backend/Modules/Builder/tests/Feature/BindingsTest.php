<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Catalog\Models\Brand;
use Modules\Catalog\Models\Category;
use Modules\Content\Models\Post;
use Modules\Content\Schemas\Post\PostStatusEnum;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('resolves the four real providers in wire types', function () {
    $this->actingAs($this->superAdminUser());
    TestCase::defaultLanguage();
    $product = $this->bindingProductFixture('linen-shirt');

    $category = Category::factory()->create(['position' => 2]);
    $category->translations()->create([
        'language_id' => TestCase::defaultLanguage()->id,
        'title' => 'Shirts',
        'slug' => 'shirts',
    ]);
    $brand = Brand::factory()->create(['position' => 1]);
    $brand->translations()->create([
        'language_id' => TestCase::defaultLanguage()->id,
        'title' => 'Northwind',
        'slug' => 'northwind',
        'description' => null,
    ]);
    $post = Post::factory()->create(['status' => PostStatusEnum::PUBLISHED]);
    $post->translations()->create([
        'language_id' => TestCase::defaultLanguage()->id,
        'title' => 'How linen is made',
        'slug' => 'how-linen-is-made',
        'content' => '<p>x</p>',
        'description' => 'A short guide.',
    ]);

    $response = $this->postJson($this->baseUrl('/admin/bindings/resolve'), [
        'locale' => 'en',
        'sources' => [
            ['provider' => 'catalog.products', 'query' => ['pick' => 'latest', 'category_id' => null, 'brand_id' => null, 'limit' => 8]],
            ['provider' => 'catalog.categories', 'query' => ['featured' => false, 'limit' => 12]],
            ['provider' => 'catalog.brands', 'query' => ['featured' => false, 'limit' => 5]],
            ['provider' => 'content.posts', 'query' => ['featured' => false, 'category_slug' => null, 'limit' => 3]],
        ],
    ])->assertOk();

    $results = collect($response->json('data.results'));
    expect($results->pluck('status')->all())->toBe(['ready', 'ready', 'ready', 'ready']);

    $productItem = $results[0]['items'][0];
    expect($productItem['id'])->toBe($product->id)
        ->and($productItem['price'])->toBe('41.65')
        ->and($productItem['compare_price'])->toBe('49.00')
        ->and($productItem['image_variants'])->toBeArray();

    expect($results[1]['items'][0]['slug'])->toBe('shirts')
        ->and($results[2]['items'][0]['slug'])->toBe('northwind')
        ->and($results[3]['items'][0]['slug'])->toBe('how-linen-is-made');
});

it('rejects invalid sources, over-12 sources and unknown locales', function () {
    $this->actingAs($this->superAdminUser());
    TestCase::defaultLanguage();

    $this->postJson($this->baseUrl('/admin/bindings/resolve'), [
        'locale' => 'en',
        'sources' => [['provider' => 'catalog.products', 'query' => ['pick' => 'latest', 'category_id' => 15, 'brand_id' => null, 'limit' => 8]]],
    ])->assertStatus(422)->assertJsonPath('code', 'query.rule:category_id');

    $many = array_fill(0, 13, ['provider' => 'catalog.brands', 'query' => ['featured' => true, 'limit' => 5]]);
    $this->postJson($this->baseUrl('/admin/bindings/resolve'), [
        'locale' => 'en',
        'sources' => $many,
    ])->assertStatus(422);

    $this->postJson($this->baseUrl('/admin/bindings/resolve'), [
        'locale' => 'zz',
        'sources' => [['provider' => 'catalog.brands', 'query' => ['featured' => true, 'limit' => 5]]],
    ])->assertStatus(422);

    // The fault provider is unknown without BUILDER_TEST_FAULTS.
    $this->postJson($this->baseUrl('/admin/bindings/resolve'), [
        'locale' => 'en',
        'sources' => [['provider' => 'test.fault', 'query' => ['mode' => 'slow']]],
    ])->assertStatus(422);
});
