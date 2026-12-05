<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Auth\Models\Permission;
use Modules\Auth\Models\User;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Content\Models\Page;
use Modules\Content\Tests\Support\SpyMediaGateway;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('creates, lists, shows, updates and deletes templates (J12, J17)', function () {
    $this->actingAs($this->superAdminUser());

    $created = $this->postJson($this->baseUrl('/admin/templates'), $this->templatePayload())
        ->assertCreated()
        ->assertJsonPath('data.name', 'Promo')
        ->assertJsonPath('data.revision', 1);
    $id = $created->json('data.id');

    $this->getJson($this->baseUrl('/admin/templates'))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $id);

    $this->getJson($this->baseUrl('/admin/templates/'.$id))
        ->assertOk()
        ->assertJsonPath('data.layout.version', 1);

    $this->patchJson($this->baseUrl('/admin/templates/'.$id), $this->templatePayload([
        'name' => 'Promo v2',
        'revision' => 1,
        'layout' => ['version' => 1, 'blocks' => []],
    ]))->assertOk()->assertJsonPath('data.revision', 2);

    $this->deleteJson($this->baseUrl('/admin/templates/'.$id))->assertStatus(204);
    $this->getJson($this->baseUrl('/admin/templates/'.$id))->assertStatus(404);
});

it('normalizes template names and rejects duplicates and over-limit (J19)', function () {
    $this->actingAs($this->superAdminUser());

    $this->postJson($this->baseUrl('/admin/templates'), $this->templatePayload(['name' => '  My   Promo  ']))
        ->assertCreated()
        ->assertJsonPath('data.name', 'My Promo');

    $this->postJson($this->baseUrl('/admin/templates'), $this->templatePayload(['name' => 'My Promo']))
        ->assertStatus(422)
        ->assertJsonPath('code', 'builder.layout.template_name_taken');

    $payload = $this->templatePayload(['name' => 'Other']);
    unset($payload['name']);
    $this->postJson($this->baseUrl('/admin/templates'), $payload)
        ->assertStatus(422)
        ->assertJsonPath('code', 'request.name');

    config(['builder.max_templates' => 1]);
    $this->postJson($this->baseUrl('/admin/templates'), $this->templatePayload(['name' => 'Third']))
        ->assertStatus(422)
        ->assertJsonPath('code', 'builder.layout.template_limit');
});

it('keeps template layout identity across create, update and show (J18)', function () {
    $this->actingAs($this->superAdminUser());
    $this->app->instance(LayoutGatewayInterface::class, $this->probeGateway());
    $this->app->instance(LayoutMediaReferences::class, $this->mediaReferencesWithProbe());

    $layout = ['version' => 1, 'blocks' => [[
        'id' => 'probe1', 'type' => 'identity-probe', 'schemaVersion' => 1,
        'props' => ['box' => new stdClass, 'tags' => [], 'items' => [new stdClass, new stdClass]],
    ]]];

    $created = $this->postJson(
        $this->baseUrl('/admin/templates'),
        $this->templatePayload(['layout' => $layout])
    )->assertCreated();
    $id = $created->json('data.id');

    $expected = json_decode((string) json_encode($layout));
    $actual = json_decode((string) $created->getContent())->data->layout;
    $this->assertJsonIdentical($expected, $actual);

    $this->patchJson($this->baseUrl('/admin/templates/'.$id), $this->templatePayload([
        'revision' => 1,
        'layout' => $layout,
    ]))->assertOk();

    $shown = json_decode((string) $this->getJson($this->baseUrl('/admin/templates/'.$id))->assertOk()->getContent())->data->layout;
    $this->assertJsonIdentical($expected, $shown);
});

it('L11-L12 saves a page as a template under the reference-change rule', function () {
    $this->actingAs($this->superAdminUser());
    TestCase::defaultLanguage();
    $page = Page::factory()->create(['status' => 'published']);
    $page->translations()->create([
        'language_id' => TestCase::defaultLanguage()->getKey(),
        'title' => 'Landing',
        'slug' => 'landing',
        'content' => null,
        'description' => null,
    ]);
    $gen = $this->generationMedia();
    $retired = $this->retiredMedia();
    $thumb = $this->generationMedia();

    DB::transaction(function () use ($page, $gen, $retired): void {
        app(LayoutGatewayInterface::class)->save(
            LayoutTarget::pageLanguage((int) $page->getKey(), (int) TestCase::defaultLanguage()->getKey()),
            LayoutDocument::fromJson((string) json_encode(['version' => 1, 'blocks' => [
                ['id' => 'a1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $gen, 'alt' => 'a']]],
                ['id' => 'a2', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $retired, 'alt' => 'a']]],
            ]])),
            0
        );
    });

    $spy = new SpyMediaGateway(app(MediaGatewayInterface::class));
    $this->app->instance(MediaGatewayInterface::class, $spy);

    $this->postJson($this->baseUrl('/admin/templates/from-page'), [
        'name' => 'From page',
        'thumbnail_media_id' => $thumb,
        'page_id' => $page->getKey(),
        'language' => 'en',
    ])->assertCreated();

    $expected = [$gen, $thumb];
    sort($expected);
    expect($spy->generationCalls)->toBe($expected);

    $spy->reset();
    $this->postJson($this->baseUrl('/admin/templates/from-page'), [
        'name' => 'From page 2',
        'thumbnail_media_id' => 999998,
        'page_id' => $page->getKey(),
        'language' => 'en',
    ])->assertStatus(422)->assertJsonPath('code', 'builder.layout.media_missing');
});

it('L13-L14 locks template thumbnails on update and delete', function () {
    $this->actingAs($this->superAdminUser());
    $thumbOld = $this->generationMedia();
    $thumbNew = $this->generationMedia();
    $layoutGen = $this->generationMedia();
    $retired = $this->retiredMedia();

    // Seeded through the gateway directly: a retired image already in
    // the layout is kept, but introducing one would 422 (L13 setup).
    $layoutBlocks = [
        ['id' => 'a1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $layoutGen, 'alt' => 'a']]],
        ['id' => 'a2', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $retired, 'alt' => 'a']]],
    ];
    $id = DB::transaction(function () use ($thumbOld, $layoutBlocks): int {
        $template = BuilderTemplate::query()->create([
            'name' => 'Seeded',
            'status' => BuilderTemplateStatusEnum::Published,
            'thumbnail_media_id' => $thumbOld,
        ]);
        app(LayoutGatewayInterface::class)->save(
            LayoutTarget::template((int) $template->getKey()),
            LayoutDocument::fromJson((string) json_encode(['version' => 1, 'blocks' => $layoutBlocks])),
            0
        );

        return (int) $template->getKey();
    });

    $spy = new SpyMediaGateway(app(MediaGatewayInterface::class));
    $this->app->instance(MediaGatewayInterface::class, $spy);

    $this->patchJson($this->baseUrl('/admin/templates/'.$id), $this->templatePayload([
        'thumbnail_media_id' => $thumbNew,
        'revision' => 1,
        'layout' => ['version' => 1, 'blocks' => [
            ['id' => 'a1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $layoutGen, 'alt' => 'a']]],
            ['id' => 'a2', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $retired, 'alt' => 'a']]],
        ]],
    ]))->assertOk();

    $expected = [$layoutGen, $thumbOld, $thumbNew];
    sort($expected);
    expect($spy->generationCalls)->toBe($expected);

    $spy->reset();
    $this->deleteJson($this->baseUrl('/admin/templates/'.$id))->assertStatus(204);

    $expectedDelete = [$layoutGen, $thumbNew];
    sort($expectedDelete);
    expect($spy->generationCalls)->toBe($expectedDelete);
});

it('requires the template permission to apply and the layout permission to copy from a page', function () {
    TestCase::defaultLanguage();
    $page = Page::factory()->create(['status' => 'published']);
    $page->translations()->create([
        'language_id' => TestCase::defaultLanguage()->getKey(),
        'title' => 'Landing',
        'slug' => 'landing-authz',
        'content' => null,
        'description' => null,
    ]);
    DB::transaction(function () use ($page): void {
        app(LayoutGatewayInterface::class)->save(
            LayoutTarget::pageLanguage((int) $page->getKey(), (int) TestCase::defaultLanguage()->getKey()),
            LayoutDocument::fromJson('{"version":1,"blocks":[{"id":"h1","type":"hero","schemaVersion":1,"props":{"heading":"Hi"}}]}'),
            0
        );
    });
    $templateId = $this->actingAs($this->superAdminUser())
        ->postJson($this->baseUrl('/admin/templates'), $this->templatePayload())
        ->assertCreated()
        ->json('data.id');

    // Only the page-side permission: applying is still refused.
    $applier = User::factory()->active()->create();
    $this->grantBuilderPermission($applier, 'content.admin.pages.layout.apply-template');
    $this->withDefaultStoreMembership($applier);
    $this->actingAs($applier);
    $this->postJson('/api/v1/content/admin/pages/'.$page->getKey().'/layouts/en/apply-template', [
        'template_id' => $templateId,
        'revision' => 1,
    ])->assertStatus(403);

    // Granting the template view permission lets the same request through.
    $this->grantBuilderPermission($applier, 'builder.admin.templates.show');
    $this->postJson('/api/v1/content/admin/pages/'.$page->getKey().'/layouts/en/apply-template', [
        'template_id' => $templateId,
        'revision' => 1,
    ])->assertOk();

    // Only the template-side permission: from-page is still refused.
    $copier = User::factory()->active()->create();
    $this->grantBuilderPermission($copier, 'builder.admin.templates.create');
    $this->withDefaultStoreMembership($copier);
    $this->actingAs($copier);
    $this->postJson($this->baseUrl('/admin/templates/from-page'), [
        'name' => 'Nope',
        'thumbnail_media_id' => null,
        'page_id' => $page->getKey(),
        'language' => 'en',
    ])->assertStatus(403);
});

it('serves the block inventory and the editor context', function () {
    $this->actingAs($this->superAdminUser());

    $blocks = $this->getJson($this->baseUrl('/admin/blocks'))->assertOk();
    $types = collect($blocks->json('data'))->pluck('type')->all();
    expect($types)->toContain('hero', 'product-grid', 'newsletter');

    $this->getJson($this->baseUrl('/admin/context'))
        ->assertOk()
        ->assertJsonPath('data.store.currency', null);
});
