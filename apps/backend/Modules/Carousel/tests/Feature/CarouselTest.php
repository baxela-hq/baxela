<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Auth\Models\User;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Carousel\Tests\Feature\HelperTrait;
use Modules\Core\Models\Language;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Media\MediaSchema;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('creates a carousel with slides and serves the public show endpoint', function () {
    $this->actingAs($this->superAdminUser());
    $media = $this->seedMedia();

    $carouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertCreated()
        ->json('data.id');

    $firstId = $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media))
        ->assertCreated()
        ->json('data.id');

    $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media, [
        // The stored key is derived from the media row, never the client.
        'image_url' => '/storage/client-supplied.jpg',
        'position' => null,
    ]))->assertCreated();

    // Public show: active slides only, ordered, localized, storage-key url.
    $this->getJson($this->baseUrl('/public/carousels/home-hero'))
        ->assertOk()
        ->assertJsonPath('data.slug', 'home-hero')
        ->assertJsonPath('data.title', 'Home Hero')
        ->assertJsonCount(2, 'data.slides')
        ->assertJsonPath('data.slides.0.id', $firstId)
        ->assertJsonPath('data.slides.0.image_url', $media->{MediaSchema::PATH})
        ->assertJsonPath('data.slides.0.title', 'Summer Sale')
        ->assertJsonPath('data.slides.0.button_text', 'Shop now');

    expect(CarouselSlide::query()->count())->toBe(2)
        ->and((int) CarouselSlide::query()->find($firstId)->{CarouselSlideSchema::POSITION})->toBe(1);
});

it('hides inactive carousels and inactive slides from the public endpoints', function () {
    $this->actingAs($this->superAdminUser());
    $media = $this->seedMedia();

    $activeId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertCreated()->json('data.id');
    $this->postJson($this->baseUrl("/admin/carousels/{$activeId}/slides"), $this->slidePayload($media))->assertCreated();
    $this->postJson($this->baseUrl("/admin/carousels/{$activeId}/slides"), $this->slidePayload($media, [
        'is_active' => false,
    ]))->assertCreated();

    $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload([
        'slug' => 'inactive-banner',
        'is_active' => false,
    ]))->assertCreated();

    $this->getJson($this->baseUrl('/public/carousels/home-hero'))
        ->assertOk()
        ->assertJsonCount(1, 'data.slides');

    $this->getJson($this->baseUrl('/public/carousels'))
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->getJson($this->baseUrl('/public/carousels/inactive-banner'))
        ->assertNotFound()
        ->assertJsonPath('code', 'http.404');
});

it('rejects duplicate and malformed slugs', function () {
    $this->actingAs($this->superAdminUser());

    $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())->assertCreated();

    $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertUnprocessable();

    $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload([
        'slug' => 'Not A Slug!',
    ]))->assertUnprocessable();
});

it('rejects unsafe urls and a target without a url', function () {
    $this->actingAs($this->superAdminUser());
    $media = $this->seedMedia();

    $carouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertCreated()->json('data.id');

    foreach (['javascript:alert(1)', 'data:text/html,hi', '//example.com', 'example.com'] as $url) {
        $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media, [
            'url' => $url,
        ]))->assertUnprocessable();
    }

    $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media, [
        'url' => '/products?category=sale#top',
    ]))->assertCreated();

    $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media, [
        'url' => null,
        'target' => '_blank',
    ]))->assertUnprocessable();
});

it('rejects unknown and cross-tenant image references', function () {
    $this->actingAs($this->superAdminUser());
    $media = $this->seedMedia();

    $carouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertCreated()->json('data.id');

    // Unknown id.
    $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media, [
        'image_media_id' => 999999,
    ]))->assertStatus(422)->assertJsonPath('code', 'carousel.slide.invalid_image');

    // Same installation, another store: the tenant scope hides the row,
    // so the id resolves to nothing.
    $foreignMediaId = app(TenantContext::class)->runForTenant(2, fn (): int => $this->seedMedia('carousel/tests/foreign.jpg')->getKey());

    $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media, [
        'image_media_id' => $foreignMediaId,
    ]))->assertStatus(422)->assertJsonPath('code', 'carousel.slide.invalid_image');
});

it('keeps slides editable after their image is gone', function () {
    $this->actingAs($this->superAdminUser());
    $media = $this->seedMedia();

    $carouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertCreated()->json('data.id');
    $slideId = $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media))
        ->assertCreated()->json('data.id');
    $secondId = $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media))
        ->assertCreated()->json('data.id');

    // The image vanishes from the media library.
    Media::query()->whereKey($media->getKey())->delete();

    // A title edit never touches the media lock, so it succeeds.
    $this->patchJson($this->baseUrl("/admin/carousels/{$carouselId}/slides/{$slideId}"), $this->slidePayload($media, [
        'translations' => [['language' => 'en', 'title' => 'Renamed']],
    ]))->assertOk()->assertJsonPath('data.translations.0.title', 'Renamed');

    // Reordering is media-free too.
    $this->patchJson($this->baseUrl("/admin/carousels/{$carouselId}/slides/reorder"), [
        'slides' => [$secondId, $slideId],
    ])->assertNoContent();

    // And the broken reference can be replaced with a fresh image.
    $replacement = $this->seedMedia('carousel/tests/replacement.jpg');
    $this->patchJson($this->baseUrl("/admin/carousels/{$carouselId}/slides/{$slideId}"), $this->slidePayload($replacement, [
        'translations' => [['language' => 'en', 'title' => 'Renamed']],
    ]))->assertOk()->assertJsonPath('data.image_media_id', $replacement->getKey());

    expect((int) CarouselSlide::query()->find($slideId)->{CarouselSlideSchema::POSITION})->toBe(2);
});

it('reorders atomically and rejects incomplete or foreign id sets', function () {
    $this->actingAs($this->superAdminUser());
    $media = $this->seedMedia();

    $carouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertCreated()->json('data.id');
    $ids = [];
    foreach (['a', 'b', 'c'] as $index => $suffix) {
        $ids[] = $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media, [
            'translations' => [['language' => 'en', 'title' => 'Slide '.$suffix]],
        ]))->assertCreated()->json('data.id');
    }

    // Partial set.
    $this->patchJson($this->baseUrl("/admin/carousels/{$carouselId}/slides/reorder"), [
        'slides' => [$ids[0], $ids[1]],
    ])->assertStatus(422)->assertJsonPath('code', 'carousel.slide.reorder_mismatch');

    // Foreign id.
    $otherCarouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload(['slug' => 'other']))
        ->assertCreated()->json('data.id');
    $foreignId = $this->postJson($this->baseUrl("/admin/carousels/{$otherCarouselId}/slides"), $this->slidePayload($media))
        ->assertCreated()->json('data.id');
    $this->patchJson($this->baseUrl("/admin/carousels/{$carouselId}/slides/reorder"), [
        'slides' => [$ids[0], $ids[1], $foreignId],
    ])->assertStatus(422)->assertJsonPath('code', 'carousel.slide.reorder_mismatch');

    // Full set, reversed: positions become 1..N in the submitted order.
    $this->patchJson($this->baseUrl("/admin/carousels/{$carouselId}/slides/reorder"), [
        'slides' => array_reverse($ids),
    ])->assertNoContent();

    $positions = CarouselSlide::query()
        ->whereIn(CarouselSlideSchema::ID, $ids)
        ->pluck(CarouselSlideSchema::POSITION, CarouselSlideSchema::ID);

    expect((int) $positions[$ids[2]])->toBe(1)
        ->and((int) $positions[$ids[1]])->toBe(2)
        ->and((int) $positions[$ids[0]])->toBe(3);
});

it('scopes every slide operation to its carousel', function () {
    $this->actingAs($this->superAdminUser());
    $media = $this->seedMedia();

    $carouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertCreated()->json('data.id');
    $slideId = $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media))
        ->assertCreated()->json('data.id');

    $otherCarouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload(['slug' => 'other']))
        ->assertCreated()->json('data.id');

    // The right slide behind the wrong parent is a 404.
    $this->getJson($this->baseUrl("/admin/carousels/{$otherCarouselId}/slides/{$slideId}"))->assertNotFound();
    $this->patchJson($this->baseUrl("/admin/carousels/{$otherCarouselId}/slides/{$slideId}"), $this->slidePayload($media))->assertNotFound();
    $this->deleteJson($this->baseUrl("/admin/carousels/{$otherCarouselId}/slides/{$slideId}"))->assertNotFound();

    // Unknown parent.
    $this->getJson($this->baseUrl('/admin/carousels/999999/slides'))->assertNotFound();
});

it('isolates tenants on the public endpoints', function () {
    $media = $this->seedMedia();

    $carousel = Carousel::query()->create([
        CarouselSchema::SLUG => 'tenant-one-hero',
        CarouselSchema::IS_ACTIVE => true,
    ]);
    $carousel->translations()->create(['language_id' => 1, 'title' => 'Tenant One']);

    // The same slug, owned by another store: the default-tenant request
    // below must never see it.
    app(TenantContext::class)->runForTenant(2, function (): void {
        $other = Carousel::query()->create([
            CarouselSchema::SLUG => 'tenant-two-hero',
            CarouselSchema::IS_ACTIVE => true,
        ]);
        $other->translations()->create(['language_id' => 1, 'title' => 'Tenant Two']);
    });

    // Tests resolve public requests to the default tenant (context: 1).
    $this->getJson($this->baseUrl('/public/carousels'))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.slug', 'tenant-one-hero');

    $this->getJson($this->baseUrl('/public/carousels/tenant-two-hero'))
        ->assertNotFound();
});

it('cascades carousel deletion to slides and translations', function () {
    $this->actingAs($this->superAdminUser());
    $media = $this->seedMedia();

    $carouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertCreated()->json('data.id');
    $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media))->assertCreated();

    $this->deleteJson($this->baseUrl("/admin/carousels/{$carouselId}"))->assertNoContent();

    expect(Carousel::query()->count())->toBe(0)
        ->and(CarouselSlide::query()->count())->toBe(0);
});

it('rejects duplicate languages and keeps untouched languages on edit', function () {
    $this->actingAs($this->superAdminUser());
    $media = $this->seedMedia();

    Language::query()->firstOrCreate(
        ['code' => 'fa'],
        ['locale' => 'fa-IR', 'name' => 'Persian', 'code3' => 'fas', 'is_active' => true],
    );

    $carouselId = $this->postJson($this->baseUrl('/admin/carousels'), $this->carouselPayload())
        ->assertCreated()->json('data.id');

    $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media, [
        'translations' => [
            ['language' => 'en', 'title' => 'English'],
            ['language' => 'en', 'title' => 'English again'],
        ],
    ]))->assertUnprocessable();

    $slideId = $this->postJson($this->baseUrl("/admin/carousels/{$carouselId}/slides"), $this->slidePayload($media, [
        'translations' => [
            ['language' => 'en', 'title' => 'English'],
            ['language' => 'fa', 'title' => 'فارسی'],
        ],
    ]))->assertCreated()->json('data.id');

    // Editing only the English row keeps the Persian one: the payload is
    // the full set, and rows are recreated from it.
    $this->patchJson($this->baseUrl("/admin/carousels/{$carouselId}/slides/{$slideId}"), $this->slidePayload($media, [
        'translations' => [
            ['language' => 'en', 'title' => 'English edited'],
            ['language' => 'fa', 'title' => 'فارسی'],
        ],
    ]))->assertOk();

    expect(CarouselSlide::query()->find($slideId)->translations()->count())->toBe(2);
});

it('denies admin routes to a plain user', function () {
    $this->actingAs(User::factory()->create());

    $this->getJson($this->baseUrl('/admin/carousels'))
        ->assertForbidden();
});
