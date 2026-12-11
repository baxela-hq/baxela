<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Auth\Models\Permission;
use Modules\Auth\Models\User;
use Modules\Auth\Schemas\GuardsEnum;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Content\Models\Page;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function () {
    TestCase::defaultLanguage();
});

/**
 * @param  array<string, string>  $props
 * @return array<string, mixed>
 */
function sitePagesTestLabelsPayload(int $revision, array $props): array
{
    return [
        'revision' => $revision,
        'layout' => ['version' => 1, 'blocks' => [
            ['id' => 'labels1', 'type' => 'page-labels', 'schemaVersion' => 1, 'props' => $props],
        ]],
    ];
}

/**
 * @return array<string, mixed>
 */
function sitePagesTestZonePayload(int $revision, string $heading = 'Above the fold'): array
{
    return [
        'revision' => $revision,
        'layout' => ['version' => 1, 'blocks' => [
            ['id' => 'z1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => $heading]],
        ]],
    ];
}

it('lists the catalog, CMS pages, languages and themes in one payload', function () {
    $page = Page::factory()->create();
    $page->translations()->create([
        'language_id' => TestCase::defaultLanguage()->getKey(),
        'title' => 'About us',
        'slug' => 'about-us',
        'content' => null,
        'description' => null,
    ]);

    $this->actingAs($this->superAdminUser());

    $this->getJson($this->baseUrl('/admin/site-pages'))
        ->assertOk()
        ->assertJsonPath('data.sitePages.0.key', 'home')
        ->assertJsonPath('data.sitePages.0.capability', 'editable')
        ->assertJsonPath('data.sitePages.1.key', 'products.list')
        ->assertJsonPath('data.sitePages.1.capability', 'semi')
        ->assertJsonPath('data.themes.1.value', 'bazaar')
        ->assertJsonPath('data.languages.0.code', 'en')
        ->assertJsonPath('data.languages.0.is_default', true)
        ->assertJsonPath('data.pages.0.id', $page->getKey())
        ->assertJsonPath('data.pages.0.translations.0.language', 'en')
        ->assertJsonPath('data.pages.0.translations.0.title', 'About us')
        ->assertJsonPath('data.pages.0.translations.0.slug', 'about-us');
});

it('denies the site-pages listing without authentication', function () {
    $this->getJson($this->baseUrl('/admin/site-pages'))->assertUnauthorized();
});

it('derives the site-pages permission from the route name', function () {
    $viewer = User::factory()->active()->create();
    $viewer->givePermissionTo(Permission::query()->firstOrCreate([
        'name' => 'builder.admin.site-pages.index',
        'guard_name' => GuardsEnum::WEB->value,
    ]));
    $this->withDefaultStoreMembership($viewer);
    $this->actingAs($viewer);

    $this->getJson($this->baseUrl('/admin/site-pages'))->assertOk();
});

it('saves and serves a semi-page zone through the page-type endpoints', function () {
    $this->actingAs($this->superAdminUser());

    $this->putJson($this->baseUrl('/admin/page-types/products.list:top/layouts/en'), sitePagesTestZonePayload(0))
        ->assertOk()
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'Above the fold');

    $this->getJson($this->baseUrl('/public/page-types/products.list:top/layouts/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'document')
        ->assertJsonPath('data.layout.blocks.0.type', 'hero');
});

it('reports the missing state publicly before the first save', function () {
    $this->getJson($this->baseUrl('/public/page-types/blog.list:bottom/layouts/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'missing')
        ->assertJsonPath('data.layout', null);
});

it('saves a labels document holding exactly one page-labels block', function () {
    $this->actingAs($this->superAdminUser());

    $this->putJson($this->baseUrl('/admin/page-types/products.list:labels/layouts/en'), sitePagesTestLabelsPayload(0, ['heading' => 'Shop']))
        ->assertOk()
        ->assertJsonPath('data.layout.blocks.0.type', 'page-labels')
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'Shop');
});

it('rejects a labels document with extra blocks or a misplaced page-labels block', function () {
    $this->actingAs($this->superAdminUser());

    $withExtra = sitePagesTestLabelsPayload(0, ['heading' => 'Shop']);
    $withExtra['layout']['blocks'][] = ['id' => 'z1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Extra']];

    $this->putJson($this->baseUrl('/admin/page-types/products.list:labels/layouts/en'), $withExtra)
        ->assertStatus(422)
        ->assertJsonPath('code', 'layout.page_labels');

    $this->putJson($this->baseUrl('/admin/page-types/products.list:top/layouts/en'), sitePagesTestLabelsPayload(0, ['heading' => 'Shop']))
        ->assertStatus(422)
        ->assertJsonPath('code', 'layout.page_labels');
});

it('rejects label fields the catalog does not declare for the page', function () {
    $this->actingAs($this->superAdminUser());

    // products.list declares only "heading"; "subtitle" belongs to
    // blog.list/brands.list.
    $this->putJson($this->baseUrl('/admin/page-types/products.list:labels/layouts/en'), sitePagesTestLabelsPayload(0, ['subtitle' => 'Nope']))
        ->assertStatus(422)
        ->assertJsonPath('code', 'props.unknown_field:subtitle');
});

it('404s an unknown zone suffix', function () {
    $this->actingAs($this->superAdminUser());

    $this->putJson($this->baseUrl('/admin/page-types/products.list:middle/layouts/en'), sitePagesTestZonePayload(0))
        ->assertNotFound();
});
