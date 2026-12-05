<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderDocument;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Content\Models\Page;
use Modules\Content\Tests\Feature\HelperTrait;
use Modules\Content\Tests\Support\SpyMediaGateway;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Models\Language;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Media\Models\Media;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('L1 keeps generation-backed, skips retired and missing', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $gen = SpyMediaGateway::generationMedia();
    $retired = SpyMediaGateway::retiredMedia();
    $missing = 999991;
    $blocks = [$this->heroBlock($gen, 'a1'), $this->heroBlock($retired, 'a2'), $this->heroBlock($missing, 'a3')];
    $this->saveLayoutDirect((int) $page->getKey(), 'en', $blocks);

    $spy = $this->bindSpyMedia();
    $this->putLayout((int) $page->getKey(), $blocks, 1)->assertOk();

    expect($spy->generationCalls)->toBe([$gen])->and($spy->rowCalls)->toBe([]);
});

it('L2 locks a removed generation-backed medium', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $gen = SpyMediaGateway::generationMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock($gen)]);

    $spy = $this->bindSpyMedia();
    $this->putLayout((int) $page->getKey(), [$this->heroBlock()], 1)->assertOk();

    expect($spy->generationCalls)->toBe([$gen]);
});

it('L3 removes retired and missing without locking', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [
        $this->heroBlock(SpyMediaGateway::retiredMedia(), 'a1'),
        $this->heroBlock(999992, 'a2'),
    ]);

    $spy = $this->bindSpyMedia();
    $this->putLayout((int) $page->getKey(), [$this->heroBlock()], 1)->assertOk();

    expect($spy->generationCalls)->toBe([])->and($spy->rowCalls)->toBe([]);
});

it('L4 replaces retired with generation-backed, locking only the new one', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $gen = SpyMediaGateway::generationMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock(SpyMediaGateway::retiredMedia())]);

    $spy = $this->bindSpyMedia();
    $this->putLayout((int) $page->getKey(), [$this->heroBlock($gen)], 1)->assertOk();

    expect($spy->generationCalls)->toBe([$gen]);
});

it('L5 replaces generation-backed with generation-backed in ascending order', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $old = SpyMediaGateway::generationMedia();
    $new = SpyMediaGateway::generationMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock($old)]);

    $spy = $this->bindSpyMedia();
    $this->putLayout((int) $page->getKey(), [$this->heroBlock($new)], 1)->assertOk();

    $expected = [$old, $new];
    sort($expected);
    expect($spy->generationCalls)->toBe($expected);
});

it('L6-L9 rejects introduced missing, retired and other-store media', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $gen = SpyMediaGateway::generationMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock($gen)]);

    $otherStore = app(TenantContext::class)->runForTenant(2, fn () => SpyMediaGateway::generationMedia());

    $cases = [
        'missing replacement' => [$this->heroBlock(999993)],
        'missing addition' => [$this->heroBlock($gen, 'a1'), $this->heroBlock(999994, 'a2')],
        'retired introduction' => [$this->heroBlock(SpyMediaGateway::retiredMedia())],
        'other store' => [$this->heroBlock($otherStore)],
    ];

    $revision = 1;
    foreach ($cases as $label => $blocks) {
        $spy = $this->bindSpyMedia();
        $response = $this->putLayout((int) $page->getKey(), $blocks, $revision);
        $response->assertStatus(422);
        expect($response->json('code'))->toBe('builder.layout.media_missing', $label);
        if ($label === 'missing replacement') {
            expect($spy->generationCalls)->toBe([]);
        }
    }
});

it('L10 applies a template whose dangling image does not block the copy', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $pageGen = SpyMediaGateway::generationMedia();
    $templateGen = SpyMediaGateway::generationMedia();
    $missing = 999995;
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock($pageGen)]);

    $templateId = DB::transaction(function () use ($templateGen, $missing): int {
        $template = BuilderTemplate::query()->create([
            'name' => 'Promo',
            'status' => BuilderTemplateStatusEnum::Published,
            'thumbnail_media_id' => null,
        ]);
        $document = LayoutDocument::fromJson((string) json_encode(
            ['version' => 1, 'blocks' => [
                ['id' => 't1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $templateGen, 'alt' => 'a']]],
                ['id' => 't2', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi', 'image' => ['media_id' => $missing, 'alt' => 'a']]],
            ]]
        ));
        app(LayoutGatewayInterface::class)->save(LayoutTarget::template((int) $template->getKey()), $document, 0);

        return (int) $template->getKey();
    });

    $spy = $this->bindSpyMedia();
    $url = $this->baseUrl($this->layoutUrl((int) $page->getKey()).'/apply-template');
    $this->postJson($url, ['template_id' => $templateId, 'revision' => 1])
        ->assertOk()
        ->assertJsonPath('data.revision', 2);

    $expected = [$pageGen, $templateGen];
    sort($expected);
    expect($spy->generationCalls)->toBe($expected);

    // L17: a second apply with the old revision conflicts and locks nothing.
    $spy->reset();
    $this->postJson($url, ['template_id' => $templateId, 'revision' => 1])->assertStatus(409);
    expect($spy->generationCalls)->toBe([])->and($spy->rowCalls)->toBe([]);
});

it('L15 locks removed-language layouts and the featured image change together', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation(withFa: true);
    $faGen = SpyMediaGateway::generationMedia();
    $featuredOld = SpyMediaGateway::generationMedia();
    $featuredNew = SpyMediaGateway::generationMedia();
    $page->update(['image_media_id' => $featuredOld]);
    $this->saveLayoutDirect((int) $page->getKey(), 'fa', [$this->heroBlock($faGen)]);

    $spy = $this->bindSpyMedia();

    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey()), [
        'status' => 'published',
        'image_media_id' => $featuredNew,
        'image_url' => null,
        'translations' => [[
            'language' => 'en',
            'title' => 'Landing v2',
            'slug' => $page->translations()->first()->slug,
            'content' => 'New body',
            'description' => null,
        ], ],
    ])->assertOk();

    $expected = [$faGen, $featuredOld, $featuredNew];
    sort($expected);
    expect($spy->generationCalls)->toBe($expected);

    $faLayout = app(LayoutGatewayInterface::class)->find(LayoutTarget::pageLanguage(
        (int) $page->getKey(),
        (int) Language::query()->where('code', 'fa')->value('id')
    ));
    expect($faLayout)->toBeNull();
});

it('L16 deletes a page with all its layouts', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $gen = SpyMediaGateway::generationMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [
        $this->heroBlock($gen, 'a1'),
        $this->heroBlock(999996, 'a2'),
    ]);

    $spy = $this->bindSpyMedia();
    $this->deleteJson($this->baseUrl('/admin/pages/'.$page->getKey()))->assertStatus(204);

    expect($spy->generationCalls)->toBe([$gen])
        ->and(Page::query()->find($page->getKey()))->toBeNull()
        ->and(BuilderDocument::query()->where('owner_id', $page->getKey())->count())->toBe(0);
});

it('X1 a generation-backed medium deleted before the read no longer locks', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $gen = SpyMediaGateway::generationMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock($gen)]);

    app(MediaGatewayInterface::class)->delete((string) $gen);

    $spy = $this->bindSpyMedia();
    $this->putLayout((int) $page->getKey(), [$this->heroBlock($gen)], 1)->assertOk();
    expect($spy->generationCalls)->toBe([]);
});

it('X5 a sibling row for the same object is untouched by one deletion', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $key = MediaObjectKey::build(1, hash('sha256', uniqid('', true)), 'jpg');
    $deleted = Media::factory()->create(['path' => $key, 'user_id' => auth()->id() ?? 1]);
    $sibling = Media::factory()->create(['path' => $key, 'user_id' => auth()->id() ?? 1]);
    app(MediaGenerationRegistry::class)->insertEligible($key);
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [
        $this->heroBlock((int) $deleted->getKey(), 'a1'),
        $this->heroBlock((int) $sibling->getKey(), 'a2'),
    ]);

    app(MediaGatewayInterface::class)->delete((string) $deleted->getKey());

    $spy = $this->bindSpyMedia();
    $this->putLayout((int) $page->getKey(), [
        $this->heroBlock((int) $deleted->getKey(), 'a1'),
        $this->heroBlock((int) $sibling->getKey(), 'a2'),
    ], 1)->assertOk();
    expect($spy->generationCalls)->toBe([(int) $sibling->getKey()]);
});

it('X6 a staging medium deleted before the read reads as missing', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $staging = SpyMediaGateway::stagingMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [$this->heroBlock($staging)]);

    app(MediaGatewayInterface::class)->delete((string) $staging);

    $this->putLayout((int) $page->getKey(), [$this->heroBlock($staging)], 1)->assertOk();

    $response = $this->putLayout((int) $page->getKey(), [$this->heroBlock($staging, 'a1'), $this->heroBlock(999997, 'a2')], 2);
    $response->assertStatus(422);
});

it('L18-L20 locks staging and legacy media on their rows', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $staging = SpyMediaGateway::stagingMedia();
    $legacy = SpyMediaGateway::legacyMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [
        $this->heroBlock($staging, 'a1'),
        $this->heroBlock($legacy, 'a2'),
    ]);

    $spy = $this->bindSpyMedia();
    $this->putLayout((int) $page->getKey(), [
        $this->heroBlock($staging, 'a1'),
        $this->heroBlock($legacy, 'a2'),
    ], 1)->assertOk();
    expect($spy->generationCalls)->toBe([])
        ->and($spy->rowCalls)->toBe([$staging, $legacy]);

    // L19: introduce staging, replace legacy with staging.
    $gen = SpyMediaGateway::generationMedia();
    $newStaging = SpyMediaGateway::stagingMedia();
    $this->saveLayoutDirect((int) $page->getKey(), 'en', [
        $this->heroBlock($gen, 'a1'),
        $this->heroBlock($legacy, 'a2'),
    ], 2);
    $spy->reset();
    $this->putLayout((int) $page->getKey(), [
        $this->heroBlock($gen, 'a1'),
        $this->heroBlock($newStaging, 'a3'),
        $this->heroBlock($staging, 'a4'),
    ], 3)->assertOk();
    expect($spy->generationCalls)->toBe([$gen]);
    // Removed legacy is row-locked too; every active row-backed id in
    // old ∪ new is locked, ascending.
    $expectedRows = [$legacy, $staging, $newStaging];
    sort($expectedRows);
    expect($spy->rowCalls)->toBe($expectedRows);
});

it('X10 a standard key with no generation row is row-backed', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $path = MediaObjectKey::build(1, hash('sha256', uniqid('', true)), 'jpg');
    $media = Media::factory()->create(['path' => $path, 'user_id' => auth()->id() ?? 1]);

    $spy = $this->bindSpyMedia();
    $this->putLayout((int) $page->getKey(), [$this->heroBlock((int) $media->getKey())], 0)->assertOk();

    expect($spy->generationCalls)->toBe([])
        ->and($spy->rowCalls)->toBe([(int) $media->getKey()]);
});
