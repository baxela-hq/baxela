<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Catalog\Models\Category;
use Modules\Catalog\Models\Image;
use Modules\Catalog\Models\Option;
use Modules\Catalog\Models\OptionValue;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Schemas\Image\ImageSchema;
use Modules\Catalog\Schemas\Product\ProductSchema;
use Modules\Catalog\Schemas\Product\ProductStatusEnum;
use Modules\Catalog\Schemas\Product\ProductTranslationSchema;
use Modules\Catalog\Tests\Feature\HelperTrait;
use Modules\Core\Models\Language;
use Modules\Core\Schemas\Language\LanguageSchema;
use Modules\Inventory\Models\InventoryStock;
use Modules\Media\Models\Media;

use function Modules\Catalog\Tests\Feature\defaultLanguage;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

/**
 * @param  array<string, mixed>  $overrides
 */
function productPayload(array $overrides = []): array
{
    defaultLanguage();

    return array_merge([
        'type' => 'simple',
        'status' => 'in_stock',
        'is_published' => true,
        'categories' => [Category::factory()->create()->id],
        'translations' => [[
            'language' => 'en',
            'title' => 'Test Product',
            'slug' => 'test-product',
            'content' => 'Long-form content',
            'description' => 'Short description',
        ]],
        'variants' => [[
            'sku' => 'SKU-'.uniqid(),
            'price' => '150',
            'quantity' => 5,
            'is_default' => true,
        ]],
    ], $overrides);
}

it('creates a product with translations, variant and stock', function () {
    $this->actingAs($this->superAdminUser());

    $response = $this->postJson($this->baseUrl('/admin/products'), productPayload())
        ->assertCreated();

    $product = Product::query()->find($response->json('data.id'));

    expect($product)->not->toBeNull()
        ->and($product->{ProductSchema::IS_PUBLISHED})->toBeTrue()
        ->and($product->translations()->count())->toBe(1)
        ->and($product->translations()->first()->{ProductTranslationSchema::SLUG})->toBe('test-product')
        ->and($product->variants()->count())->toBe(1);

    // The variant's quantity landed in inventory
    $variant = $product->variants()->first();
    expect((int) InventoryStock::query()->where('variant_id', $variant->id)->value('quantity'))->toBe(5);
});

it('creates a variable product with per-variant option values', function () {
    $this->actingAs($this->superAdminUser());

    $option = Option::query()->create(['position' => 1]);
    $small = OptionValue::query()->create(['option_id' => $option->id, 'position' => 1]);
    $large = OptionValue::query()->create(['option_id' => $option->id, 'position' => 2]);

    $response = $this->postJson($this->baseUrl('/admin/products'), productPayload([
        'type' => 'variable',
        'variants' => [
            ['sku' => 'VAR-S', 'price' => '10.00', 'quantity' => 5, 'is_default' => true, 'option_value_ids' => [$small->id]],
            ['sku' => 'VAR-L', 'price' => '10.00', 'quantity' => 5, 'is_default' => false, 'option_value_ids' => [$large->id]],
        ],
    ]))->assertCreated();

    $product = Product::query()->find($response->json('data.id'));
    $variant = $product->variants()->where('sku', 'VAR-S')->first();

    expect($product->variants()->count())->toBe(2)
        ->and($variant->optionValues()->pluck('id')->all())->toBe([$small->id]);
});

it('rejects duplicate language pairs in translations', function () {
    $this->actingAs($this->superAdminUser());

    $payload = productPayload([
        'translations' => [
            ['language' => 'en', 'title' => 'One', 'slug' => 'one', 'content' => 'Content', 'description' => null],
            ['language' => 'en', 'title' => 'Two', 'slug' => 'one', 'content' => 'Content', 'description' => null],
        ],
    ]);

    $this->postJson($this->baseUrl('/admin/products'), $payload)
        ->assertStatus(422)
        ->assertJsonPath('code', 'http.422');

    expect(Product::count())->toBe(0);
});

it('suffixes a duplicate slug instead of rejecting it', function () {
    $this->actingAs($this->superAdminUser());

    $this->postJson($this->baseUrl('/admin/products'), productPayload())->assertCreated();

    $this->postJson($this->baseUrl('/admin/products'), productPayload([
        'translations' => [[
            'language' => 'en',
            'title' => 'Test Product',
            'slug' => 'test-product',
            'content' => 'Long-form content',
            'description' => null,
        ]],
    ]))
        ->assertCreated()
        ->assertJsonPath('data.translations.0.slug', 'test-product-2');
});

it('rejects a platform-reserved slug', function () {
    $this->actingAs($this->superAdminUser());

    $response = $this->postJson($this->baseUrl('/admin/products'), productPayload([
        'translations' => [[
            'language' => 'en',
            'title' => 'Checkout',
            'slug' => 'checkout',
            'content' => 'Long-form content',
            'description' => null,
        ]],
    ]))->assertStatus(422);

    expect($response->json('errors')['translations.0.slug'])->not->toBeEmpty();
});

it('updates a product and its translations', function () {
    $this->actingAs($this->superAdminUser());

    $productId = $this->postJson($this->baseUrl('/admin/products'), productPayload())
        ->assertCreated()->json('data.id');

    $this->patchJson($this->baseUrl('/admin/products/'.$productId), productPayload([
        'is_published' => false,
        'translations' => [[
            'language' => 'en',
            'title' => 'Renamed Product',
            'slug' => 'renamed-product',
            'content' => 'Long-form content',
            'description' => null,
        ]],
    ]))->assertOk();

    $product = Product::query()->findOrFail($productId);

    $translation = $product->translations()->first();

    expect($translation)->not->toBeNull()
        ->and($translation->{ProductTranslationSchema::TITLE})->toBe('Renamed Product')
        ->and((bool) $product->{ProductSchema::IS_PUBLISHED})->toBeFalse();
});

it('soft-deletes a product', function () {
    $this->actingAs($this->superAdminUser());

    $productId = $this->postJson($this->baseUrl('/admin/products'), productPayload())
        ->assertCreated()->json('data.id');

    $this->deleteJson($this->baseUrl('/admin/products/'.$productId))
        ->assertNoContent();

    expect(Product::query()->find($productId))->toBeNull()
        ->and(Product::withTrashed()->find($productId))->not->toBeNull();
});

it('attaches one photo per variant on create', function () {
    $this->actingAs($this->superAdminUser());

    // §6.4 locks every attached generation before the reference writes.
    $galleryPhoto = Media::factory()->create();
    $variantPhoto = Media::factory()->create();

    $response = $this->postJson($this->baseUrl('/admin/products'), productPayload([
        'images' => [[
            'media_id' => $galleryPhoto->getKey(),
            'url' => 'https://example.com/gallery.jpg',
            'collection' => 'photos',
            'position' => 1,
        ]],
        'variants' => [[
            'sku' => 'SKU-'.uniqid(),
            'price' => '150',
            'quantity' => 5,
            'is_default' => true,
            'image' => ['media_id' => $variantPhoto->getKey(), 'url' => 'https://example.com/variant.jpg'],
        ]],
    ]))->assertCreated();

    $product = Product::query()->find($response->json('data.id'));
    $variant = $product->variants()->first();

    $image = Image::query()->where(ImageSchema::VARIANT_ID, $variant->id)->first();

    expect($image)->not->toBeNull()
        ->and($image->{ImageSchema::MEDIA_ID})->toBe($variantPhoto->getKey())
        ->and($image->{ImageSchema::PRODUCT_ID})->toBe($product->id)
        // the variant photo stays out of the product gallery
        ->and($product->images()->pluck(ImageSchema::MEDIA_ID)->all())->toBe([$galleryPhoto->getKey()]);

    $this->getJson($this->baseUrl('/admin/products/'.$product->id))
        ->assertOk()
        ->assertJsonPath('data.variants.0.image.media_id', $variantPhoto->getKey())
        ->assertJsonPath('data.variants.0.image.variant_id', $variant->id)
        ->assertJsonCount(1, 'data.images');
});

it('re-attaches variant photos to the recreated variants on update', function () {
    $this->actingAs($this->superAdminUser());

    $variantPhoto = Media::factory()->create();
    $sku = 'SKU-'.uniqid();
    $variant = ['sku' => $sku, 'price' => '150', 'quantity' => 5, 'is_default' => true];
    $withPhoto = $variant + ['image' => ['media_id' => $variantPhoto->getKey(), 'url' => 'https://example.com/variant.jpg']];

    $productId = $this->postJson($this->baseUrl('/admin/products'), productPayload([
        'variants' => [$withPhoto],
    ]))->assertCreated()->json('data.id');

    $oldVariantId = Product::query()->find($productId)->variants()->first()->id;

    // Variants are deleted and recreated on every save — the photo must
    // follow the fresh variant id.
    $this->patchJson($this->baseUrl('/admin/products/'.$productId), productPayload([
        'variants' => [$withPhoto],
    ]))->assertOk();

    $newVariant = Product::query()->find($productId)->variants()->first();
    expect($newVariant->id)->not->toBe($oldVariantId)
        ->and($newVariant->images()->pluck(ImageSchema::MEDIA_ID)->all())->toBe([$variantPhoto->getKey()]);

    // image: null leaves the recreated variant without a photo
    $this->patchJson($this->baseUrl('/admin/products/'.$productId), productPayload([
        'variants' => [$variant + ['image' => null]],
    ]))->assertOk();

    expect(Image::query()
        ->where(ImageSchema::PRODUCT_ID, $productId)
        ->whereNotNull(ImageSchema::VARIANT_ID)
        ->count())->toBe(0);
});

it('creates two products and lists them newest-first', function () {
    $this->actingAs($this->superAdminUser());

    $firstId = $this->postJson($this->baseUrl('/admin/products'), productPayload())
        ->assertCreated()
        ->json('data.id');

    $secondId = $this->postJson($this->baseUrl('/admin/products'), productPayload([
        'translations' => [[
            'language' => 'en',
            'title' => 'Plain Product',
            'slug' => 'plain-product',
            'content' => 'Long-form content',
            'description' => null,
        ]],
    ]))
        ->assertCreated()
        ->json('data.id');

    $ids = collect(
        $this->getJson($this->baseUrl('/admin/products'))->json('data')
    )->pluck('id');

    expect($ids)->toContain($firstId)->toContain($secondId)
        ->and($ids->first())->toBe($secondId);
});

it('lists products whose translations reference a disabled language', function () {
    $this->actingAs($this->superAdminUser());

    $english = defaultLanguage();

    $persian = Language::query()->create([
        LanguageSchema::LOCALE => 'fa',
        LanguageSchema::NAME => 'Persian',
        LanguageSchema::CODE => 'fa',
        LanguageSchema::CODE3 => 'fas',
        LanguageSchema::IS_RTL => true,
        LanguageSchema::IS_ACTIVE => false,
        LanguageSchema::IS_DEFAULT => false,
    ]);

    $product = Product::factory()->create([
        ProductSchema::STATUS => ProductStatusEnum::IN_STOCK,
        ProductSchema::IS_PUBLISHED => true,
    ]);

    foreach ([[$english, 'English title'], [$persian, 'Persian title']] as [$language, $title]) {
        $product->translations()->create([
            ProductTranslationSchema::LANGUAGE_ID => $language->id,
            ProductTranslationSchema::TITLE => $title,
            ProductTranslationSchema::SLUG => str($title)->slug()->value(),
            ProductTranslationSchema::CONTENT => 'Content',
        ]);
    }

    $response = $this->getJson($this->baseUrl('/admin/products'))->assertOk();

    $languages = array_column(
        $response->json('data.0.translations'),
        ProductTranslationSchema::COL_LANGUAGE,
    );

    expect($languages)->toContain('en', 'fa');
});
