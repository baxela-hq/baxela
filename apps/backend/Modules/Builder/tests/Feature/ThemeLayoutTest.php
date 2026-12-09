<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Auth\Models\User;
use Modules\Builder\Actions\Admin\ThemeLayout\InitializeThemeLayoutAction;
use Modules\Builder\Models\BuilderThemeLayout;
use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwner;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Models\Language;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Tenant\Models\Tenant;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function () {
    // The layout actions resolve 'en' among the store's active
    // languages; it is also the default language the initializer seeds.
    TestCase::defaultLanguage();
});

/**
 * @return array<string, mixed>
 */
function themeLayoutPayload(int $revision, string $heading = 'Chrome'): array
{
    return [
        'revision' => $revision,
        'layout' => ['version' => 1, 'blocks' => [
            ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => $heading]],
        ]],
    ];
}

function themeOwnerRow(string $theme, string $region): ?BuilderThemeLayout
{
    return BuilderThemeLayout::query()
        ->where(BuilderThemeLayoutSchema::THEME, $theme)
        ->where(BuilderThemeLayoutSchema::REGION, $region)
        ->first();
}

it('initializes a never-edited region for the default language on first read', function () {
    $this->actingAs($this->superAdminUser());

    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'document')
        ->assertJsonPath('data.revision', 1);

    // The seeded composition mirrors the coded chrome: announcement +
    // header blocks, header bound to the navigation.menu provider.
    $response = $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'))->json('data');
    expect(array_map(static fn ($block) => $block['type'], $response['layout']['blocks']))
        ->toBe(['announcement-bar', 'header']);

    $owner = themeOwnerRow('bazaar', 'header');
    expect($owner)->not->toBeNull()
        ->and($owner->{BuilderThemeLayoutSchema::INITIALIZED_AT})->not->toBeNull();
});

it('seeds the default language regardless of the first requested locale (C33)', function () {
    Language::query()->firstOrCreate(
        ['code' => 'fa'],
        ['locale' => 'fa', 'name' => 'Persian', 'code3' => 'fas', 'is_default' => false, 'is_active' => true]
    );

    $this->actingAs($this->superAdminUser());

    // First request lands on the NON-default locale.
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/footer/fa'))
        ->assertOk()
        ->assertJsonPath('data.state', 'missing');

    // The default-language composition must exist — the request locale
    // is never permission to initialize in that language.
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/footer/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'document');

    // And the region is initialized: a later fa request still resolves
    // missing (the merchant edits it explicitly).
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/footer/fa'))
        ->assertOk()
        ->assertJsonPath('data.state', 'missing');
});

it('distinguishes empty (deliberate disable) from missing', function () {
    $this->actingAs($this->superAdminUser());

    $this->putJson($this->baseUrl('/admin/themes/bazaar/layouts/home/en'), [
        'revision' => 0,
        'layout' => ['version' => 1, 'blocks' => []],
    ])->assertOk()->assertJsonPath('data.revision', 1);

    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/home/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'empty');
});

it('never reseeds an emptied or hard-deleted region (durable marker)', function () {
    $this->actingAs($this->superAdminUser());

    // Initialize through the read path.
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'))->assertOk();

    // Empty via the supported lifecycle.
    $this->putJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'), [
        'revision' => 1,
        'layout' => ['version' => 1, 'blocks' => []],
    ])->assertOk();

    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'empty');

    // Even a hard delete through the gateway cannot resurrect the
    // default composition: the marker owns the decision.
    $owner = themeOwnerRow('bazaar', 'header');
    DB::transaction(function () use ($owner): void {
        app(LayoutGatewayInterface::class)->deleteAll(
            LayoutOwner::themeLayout((int) $owner->getKey())
        );
    });

    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'missing')
        ->assertJsonPath('data.layout', null);

    expect(themeOwnerRow('bazaar', 'header')->{BuilderThemeLayoutSchema::INITIALIZED_AT})->not->toBeNull();
});

it('adopts an existing document instead of seeding over it', function () {
    $this->actingAs($this->superAdminUser());

    // A merchant save that beats the initializer owns the region.
    $this->putJson($this->baseUrl('/admin/themes/bazaar/layouts/footer/en'), themeLayoutPayload(0, 'Merchant footer'))
        ->assertOk();

    expect(themeOwnerRow('bazaar', 'footer')->{BuilderThemeLayoutSchema::INITIALIZED_AT})->not->toBeNull();

    // The read serves the merchant's composition — never the default.
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/footer/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'document')
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'Merchant footer');
});

it('is idempotent under repeated initialization', function () {
    app(InitializeThemeLayoutAction::class)->handle('bazaar', 'home');
    app(InitializeThemeLayoutAction::class)->handle('bazaar', 'home');

    $owner = themeOwnerRow('bazaar', 'home');
    $documents = app(LayoutGatewayInterface::class)->mediaReferences(LayoutOwner::themeLayout((int) $owner->getKey()));
    expect(true)->toBeTrue(); // mediaReferences walks every language document.

    $this->actingAs($this->superAdminUser());
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/home/en'))
        ->assertOk()
        ->assertJsonPath('data.revision', 1)
        ->assertJsonPath('data.state', 'document');

    expect(BuilderThemeLayout::query()->where(BuilderThemeLayoutSchema::THEME, 'bazaar')->count())->toBe(1);
});

it('404s a coded theme, an unknown region and an unknown language', function () {
    $this->actingAs($this->superAdminUser());

    $this->getJson($this->baseUrl('/admin/themes/default/layouts/header/en'))->assertNotFound();
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/sidebar/en'))->assertNotFound();
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/zz'))->assertNotFound();
});

it('serves the same contract on the public endpoint', function () {
    $this->getJson($this->baseUrl('/public/themes/bazaar/layouts/footer/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'document')
        ->assertJsonPath('data.layout.blocks.0.type', 'footer');

    $this->getJson($this->baseUrl('/public/themes/default/layouts/footer/en'))->assertNotFound();
});

it('keeps tenants isolated: layouts, markers and adoption never cross', function () {
    $a = $this->transferStore('theme-a');
    $b = $this->transferStore('theme-b');
    $this->actingAs($this->superAdminUser());

    // Admin requests select the store through X-Tenant-Id (the admin
    // host contract, ResolveTenant priority 1); the platform super-admin
    // passes the membership boundary on any store.
    $asA = ['X-Tenant-Id' => (string) $a->getKey()];
    $asB = ['X-Tenant-Id' => (string) $b->getKey()];

    $this->putJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'), themeLayoutPayload(0, 'Store A header'), $asA)
        ->assertOk();

    // Store B initializes independently — the default composition,
    // never store A's customization.
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'), $asB)
        ->assertOk()
        ->assertJsonPath('data.state', 'document')
        ->assertJsonPath('data.layout.blocks.0.type', 'announcement-bar');

    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'), $asA)
        ->assertOk()
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'Store A header');

    // One owner row per store, each stamped with its own tenant.
    $rows = DB::table('builder_theme_layouts')->get();
    expect($rows->count())->toBe(2)
        ->and($rows->where('tenant_id', $a->getKey())->count())->toBe(1)
        ->and($rows->where('tenant_id', $b->getKey())->count())->toBe(1);
});

it('is non-destructive when the default language changes after initialization', function () {
    Language::query()->firstOrCreate(
        ['code' => 'fa'],
        ['locale' => 'fa', 'name' => 'Persian', 'code3' => 'fas', 'is_default' => false, 'is_active' => true]
    );

    $this->actingAs($this->superAdminUser());
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/home/en'))->assertOk();

    // The merchant switches the store's default language to fa.
    Language::query()->where('code', 'en')->update(['is_default' => false]);
    Language::query()->where('code', 'fa')->update(['is_default' => true]);

    // No reseed, no overwrite: fa resolves missing until edited
    // explicitly; the en composition is intact.
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/home/fa'))
        ->assertOk()
        ->assertJsonPath('data.state', 'missing');

    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/home/en'))
        ->assertOk()
        ->assertJsonPath('data.state', 'document')
        ->assertJsonPath('data.revision', 1);
});

it('enforces the derived permissions: show alone cannot save', function () {
    $viewer = User::factory()->active()->create();
    $this->grantBuilderPermission($viewer, 'builder.admin.themes.layout.show');
    $this->withDefaultStoreMembership($viewer);
    $this->actingAs($viewer);

    // The read initializes the region (revision 1).
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'))->assertOk();
    $this->putJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'), themeLayoutPayload(0))
        ->assertForbidden();

    $editor = User::factory()->active()->create();
    $this->grantBuilderPermission($editor, 'builder.admin.themes.layout.update');
    $this->withDefaultStoreMembership($editor);
    $this->actingAs($editor);

    // The update permission alone does not grant the read.
    $this->getJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'))->assertForbidden();
    $this->putJson($this->baseUrl('/admin/themes/bazaar/layouts/header/en'), themeLayoutPayload(1))
        ->assertOk();
});

it('seeds the module seeder idempotently for the default store', function () {
    $seeder = new \Modules\Builder\Database\Seeders\BuilderThemeLayoutSeeder;
    $seeder->run();

    $owners = BuilderThemeLayout::query()->get();
    expect($owners->count())->toBe(3)
        ->and($owners->pluck(BuilderThemeLayoutSchema::REGION)->sort()->values()->all())->toBe(['footer', 'header', 'home']);

    // A re-run changes nothing.
    $seeder->run();
    expect(BuilderThemeLayout::query()->count())->toBe(3);
});

it('provisions a new tenant through TenantProvisionedEvent', function () {
    // A pre-existing store, so the provisioned tenant's id differs from
    // every row that existed before (row assertions go by tenant_id).
    $this->transferStore('theme-existing');

    $owner = User::factory()->create();
    $tenant = app(\Modules\Tenant\Actions\User\Onboarding\ProvisionTenantAction::class)->handle($owner, [
        'slug' => 'theme-provisioned',
        'name' => 'Theme Provisioned',
    ]);

    $rows = DB::table('builder_theme_layouts')->where('tenant_id', $tenant->getKey())->get();
    expect($rows->count())->toBe(3)
        ->and($rows->pluck('region')->sort()->values()->all())->toBe(['footer', 'header', 'home'])
        ->and($rows->firstWhere('region', 'home')->initialized_at)->not->toBeNull();

    // The listener's runForTenant restored the context: the row set
    // contains nothing outside the provisioned store.
    expect(DB::table('builder_theme_layouts')->whereNot('tenant_id', $tenant->getKey())->count())->toBe(0);
});

it('resolves bindings for the new providers through the canvas resolver', function () {
    $resolver = app(\Modules\Builder\Bindings\BindingResolver::class);

    $menu = \Modules\Menu\Models\Menu::factory()->create(['location' => 'header', 'is_active' => true]);
    $menu->translations()->create([
        'language_id' => TestCase::defaultLanguage()->getKey(),
        'title' => 'Main navigation',
    ]);
    $link = \Modules\Menu\Models\MenuLink::factory()->create([
        'menu_id' => $menu->getKey(),
        'parent_id' => null,
        'position' => 1,
        'url' => '/',
        'target' => '_self',
    ]);
    $link->translations()->create([
        'language_id' => TestCase::defaultLanguage()->getKey(),
        'title' => 'Home',
    ]);

    $results = $resolver->resolve([
        ['provider' => 'navigation.menu', 'query' => ['location' => 'header']],
    ], 'en', \Modules\Builder\Bindings\BindingBudgets::nowMs());

    expect($results[0]['status'])->toBe('ready')
        // The model casts location to its enum; the wire form (both the
        // canvas JSON and the storefront HTTP path) is the string value.
        ->and($results[0]['items'][0]['location']->value)->toBe('header')
        ->and($results[0]['items'][0]['links'][0]['title'])->toBe('Home');

    // An unknown carousel slug resolves empty, never an error.
    $results = $resolver->resolve([
        ['provider' => 'carousel.slides', 'query' => ['slug' => 'missing-carousel']],
    ], 'en', \Modules\Builder\Bindings\BindingBudgets::nowMs());

    expect($results[0]['status'])->toBe('empty')
        ->and($results[0]['items'])->toBe([]);
});

it('lists the theme registry with the store languages for the builder themes page', function () {
    $this->actingAs($this->superAdminUser());

    $this->getJson($this->baseUrl('/admin/themes'))
        ->assertOk()
        ->assertJsonCount(2, 'data.themes')
        ->assertJsonPath('data.themes.0.value', 'default')
        ->assertJsonPath('data.themes.0.type', 'coded')
        ->assertJsonPath('data.themes.1.value', 'bazaar')
        ->assertJsonPath('data.themes.1.type', 'block')
        ->assertJsonPath('data.languages.0.code', 'en')
        ->assertJsonPath('data.languages.0.is_default', true);
});

it('denies the themes listing without authentication', function () {
    $this->getJson($this->baseUrl('/admin/themes'))->assertUnauthorized();
});
