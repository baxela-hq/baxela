<?php

use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Content\Actions\Public\Page\ShowHomeAction;
use Modules\Content\Models\Page;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Tests\Feature\HelperTrait;
use Modules\Core\Support\Tenancy\TenantContext;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

/**
 * A full page-update payload, as the admin panel sends it.
 *
 * @return array<string, mixed>
 */
function updatePayload(bool $isHome): array
{
    return [
        'status' => 'published',
        'is_home' => $isHome,
        'translations' => [[
            'language' => 'en',
            'title' => 'Landing',
            'slug' => 'landing-edit',
            'content' => 'Body',
            'description' => null,
        ]],
    ];
}

it('designates a page as home through the update path', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();

    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey()), updatePayload(true))
        ->assertOk()
        ->assertJsonPath('data.is_home', true);

    expect($page->refresh()->is_home)->toBeTrue();
});

it('moves the designation through the dedicated home endpoint', function () {
    $this->actingAs($this->superAdminUser());
    $first = $this->makePageWithTranslation();
    $second = $this->makePageWithTranslation();

    $this->patchJson($this->baseUrl('/admin/pages/'.$first->getKey().'/home'), ['is_home' => true])
        ->assertOk()
        ->assertJsonPath('data.is_home', true);

    // The second designation moves the first — one home per store, and
    // the public endpoint serves the new one without a form re-submit.
    $this->patchJson($this->baseUrl('/admin/pages/'.$second->getKey().'/home'), ['is_home' => true])
        ->assertOk()
        ->assertJsonPath('data.is_home', true);

    expect($second->refresh()->is_home)->toBeTrue()
        ->and($first->refresh()->is_home)->toBeNull();

    $this->getJson($this->baseUrl('/public/home'))
        ->assertOk()
        ->assertJsonPath('data.title', 'Landing');
});

it('clears the designation through the dedicated home endpoint', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey().'/home'), ['is_home' => true])->assertOk();

    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey().'/home'), ['is_home' => false])
        ->assertOk()
        ->assertJsonPath('data.is_home', false);

    expect($page->refresh()->is_home)->toBeNull();
    $this->getJson($this->baseUrl('/public/home'))
        ->assertStatus(404)
        ->assertJsonPath('code', 'home_not_set');
});

it('rejects a home request without the flag', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();

    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey().'/home'), [])
        ->assertStatus(422);
});

it('keeps exactly one home per store when the designation moves', function () {
    $this->actingAs($this->superAdminUser());
    $first = $this->makePageWithTranslation();
    $second = $this->makePageWithTranslation();

    $this->patchJson($this->baseUrl('/admin/pages/'.$first->getKey()), updatePayload(true))->assertOk();
    expect($first->refresh()->is_home)->toBeTrue();

    $this->patchJson($this->baseUrl('/admin/pages/'.$second->getKey()), updatePayload(true))->assertOk();
    expect($second->refresh()->is_home)->toBeTrue()
        ->and($first->refresh()->is_home)->toBeNull();
});

it('keeps the designation through a normal page edit without the key', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey()), updatePayload(true))->assertOk();

    // A normal edit carries no is_home key: the flag survives.
    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey()), [
        'status' => 'published',
        'translations' => [[
            'language' => 'en',
            'title' => 'Landing (edited)',
            'slug' => 'landing-edit',
            'content' => 'Body',
            'description' => null,
        ]],
    ])->assertOk();

    expect($page->refresh()->is_home)->toBeTrue();
});

it('serves the designated home publicly with its layout', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock()]);
    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey()), updatePayload(true))->assertOk();

    $public = $this->getJson($this->baseUrl('/public/home'));
    $public->assertOk()->assertJsonPath('data.title', 'Landing');
    $layout = json_decode((string) $public->getContent())->data->layout;
    expect($layout->blocks[0]->type)->toBe('hero')
        ->and($layout->blocks[0]->props->heading)->toBe('Hi');
});

it('carries the designation in the admin list (the badge source)', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey().'/home'), ['is_home' => true])->assertOk();

    // The list action selects explicit columns — without is_home among
    // them the resource would report every page as not-home.
    $list = $this->getJson($this->baseUrl('/admin/pages'));
    $list->assertOk();
    /** @var list<array<string, mixed>> $rows */
    $rows = $list->json('data');
    expect(collect($rows)->firstWhere('id', $page->getKey())['is_home'])->toBeTrue()
        ->and(collect($rows)->where('is_home', true)->count())->toBe(1);
});

it('answers home_not_set when nothing is designated', function () {
    $this->makePageWithTranslation(); // a page exists, but is not the home

    $this->getJson($this->baseUrl('/public/home'))
        ->assertStatus(404)
        ->assertJsonPath('code', 'home_not_set');
});

it('answers home_not_set when the designated page is unpublished', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey()), updatePayload(true))->assertOk();

    $page->forceFill([PageSchema::STATUS => 'draft'])->save();

    $this->getJson($this->baseUrl('/public/home'))
        ->assertStatus(404)
        ->assertJsonPath('code', 'home_not_set');
});

it('falls back to the stored translation when the locale is missing', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation(); // en only
    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey()), updatePayload(true))->assertOk();

    $public = $this->getJson($this->baseUrl('/public/home'), ['Accept-Language' => 'fa']);
    $public->assertOk()->assertJsonPath('data.title', 'Landing');
});

it('never leaks another store\'s home (tenant isolation)', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey()), updatePayload(true))->assertOk();

    $tenancy = app(TenantContext::class);
    $tenancy->forTenant(999);
    try {
        expect(app(ShowHomeAction::class)->handle())->toBeNull();
    } finally {
        $tenancy->forTenant(1);
    }
    expect(app(ShowHomeAction::class)->handle())->not->toBeNull();
});

it('enforces the single-home index at the database level', function () {
    $first = $this->makePageWithTranslation();
    $second = $this->makePageWithTranslation();

    $first->forceFill([PageSchema::IS_HOME => true])->save();

    // The partial unique index refuses a second home on the tenant,
    // whatever the application layer does. On PostgreSQL the violated
    // statement aborts the surrounding transaction, so the refusal is
    // asserted inside a savepoint that is rolled back afterwards.
    DB::beginTransaction();
    try {
        $second->forceFill([PageSchema::IS_HOME => true])->save();
        $this->fail('the index did not refuse a second home');
    } catch (UniqueConstraintViolationException) {
        DB::rollBack();
    }
    expect($first->refresh()->is_home)->toBeTrue()
        ->and($second->refresh()->is_home)->toBeNull();
});
