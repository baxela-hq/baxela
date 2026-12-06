<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Builder\Models\BuilderPageType;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Core\Models\Language;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function () {
    // The Builder suite does not seed languages by default; the layout
    // actions resolve 'en' among the store's active languages.
    TestCase::defaultLanguage();
});

/**
 * @return array<string, mixed>
 */
function pageTypeLayoutPayload(int $revision, string $heading = 'Product page'): array
{
    return [
        'revision' => $revision,
        'layout' => ['version' => 1, 'blocks' => [
            ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => $heading]],
        ]],
    ];
}

it('answers revision 0 and a null layout for a type never edited', function () {
    $this->actingAs($this->superAdminUser());

    $this->getJson($this->baseUrl('/admin/page-types/product/layouts/en'))
        ->assertOk()
        ->assertJsonPath('data.revision', 0)
        ->assertJsonPath('data.layout', null);
});

it('404s an unknown page type and an unknown language', function () {
    $this->actingAs($this->superAdminUser());

    $this->getJson($this->baseUrl('/admin/page-types/brand/layouts/en'))
        ->assertNotFound();
    $this->getJson($this->baseUrl('/admin/page-types/product/layouts/zz'))
        ->assertNotFound();
});

it('saves and shows a page-type layout, creating the owner row lazily', function () {
    $this->actingAs($this->superAdminUser());

    $this->putJson($this->baseUrl('/admin/page-types/product/layouts/en'), pageTypeLayoutPayload(0))
        ->assertOk()
        ->assertJsonPath('data.revision', 1)
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'Product page');

    expect(BuilderPageType::query()->where('type', 'product')->count())->toBe(1);

    $this->getJson($this->baseUrl('/admin/page-types/product/layouts/en'))
        ->assertOk()
        ->assertJsonPath('data.revision', 1)
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'Product page');
});

it('refuses a stale revision with 409 (J17 semantics)', function () {
    $this->actingAs($this->superAdminUser());

    $this->putJson($this->baseUrl('/admin/page-types/category/layouts/en'), pageTypeLayoutPayload(0))->assertOk();

    $this->putJson($this->baseUrl('/admin/page-types/category/layouts/en'), pageTypeLayoutPayload(0, 'Too late'))
        ->assertStatus(409);
});

it('keeps the two types and two languages independent', function () {
    $this->actingAs($this->superAdminUser());
    Language::query()->firstOrCreate(
        ['code' => 'fa'],
        ['locale' => 'fa', 'name' => 'Persian', 'code3' => 'fas', 'is_default' => false, 'is_active' => true]
    );

    $this->putJson($this->baseUrl('/admin/page-types/product/layouts/en'), pageTypeLayoutPayload(0, 'Product en'))->assertOk();
    $this->putJson($this->baseUrl('/admin/page-types/category/layouts/en'), pageTypeLayoutPayload(0, 'Category en'))->assertOk();

    // The category layout exists independently of the product's.
    $this->getJson($this->baseUrl('/admin/page-types/product/layouts/en'))
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'Product en');
    $this->getJson($this->baseUrl('/admin/page-types/category/layouts/en'))
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'Category en');

    // A second language of the same type starts at revision 0.
    $this->getJson($this->baseUrl('/admin/page-types/product/layouts/fa'))
        ->assertOk()
        ->assertJsonPath('data.revision', 0);

    expect(BuilderPageType::query()->count())->toBe(2);
});

it('serves the page-type layout publicly for the storefront', function () {
    $this->actingAs($this->superAdminUser());
    $this->putJson($this->baseUrl('/admin/page-types/product/layouts/en'), pageTypeLayoutPayload(0))->assertOk();

    $this->getJson($this->baseUrl('/public/page-types/product/layouts/en'))
        ->assertOk()
        ->assertJsonPath('data.layout.blocks.0.type', 'hero')
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'Product page');
});

it('answers the public endpoint with a null layout before the first save', function () {
    $this->getJson($this->baseUrl('/public/page-types/category/layouts/en'))
        ->assertOk()
        ->assertJsonPath('data.layout', null);
});
