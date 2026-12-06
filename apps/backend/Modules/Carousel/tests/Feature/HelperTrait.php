<?php

namespace Modules\Carousel\Tests\Feature;

use Modules\Auth\Models\User;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Media\MediaSchema;
use Tests\TestCase;

trait HelperTrait
{
    public function baseUrl(string $endpoint): string
    {
        return 'api/v1/carousel'.$endpoint;
    }

    public function superAdminUser(): User
    {
        return User::factory()->superAdmin()->create();
    }

    /**
     * A store-owned media row with a deterministic storage key, so slide
     * payloads can assert the derived image_url.
     */
    public function seedMedia(string $path = 'carousel/tests/hero.jpg'): Media
    {
        return Media::query()->create([
            MediaSchema::USER_ID => 1,
            MediaSchema::DISK => 'public',
            MediaSchema::PATH => $path,
            MediaSchema::NAME => 'hero',
            MediaSchema::FILENAME => 'hero.jpg',
            MediaSchema::EXTENSION => 'jpg',
            MediaSchema::MIME_TYPE => 'image/jpeg',
            MediaSchema::SIZE => 1024,
            MediaSchema::METADATA => null,
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    public function carouselPayload(array $overrides = []): array
    {
        TestCase::defaultLanguage();

        return array_merge([
            'slug' => 'home-hero',
            'is_active' => true,
            'translations' => [[
                'language' => 'en',
                'title' => 'Home Hero',
                'description' => 'Homepage main banner',
            ]],
        ], $overrides);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    public function slidePayload(Media $media, array $overrides = []): array
    {
        return array_merge([
            'position' => null,
            'is_active' => true,
            'image_media_id' => $media->getKey(),
            'image_url' => $media->{MediaSchema::PATH},
            'url' => '/products',
            'target' => '_self',
            'translations' => [[
                'language' => 'en',
                'title' => 'Summer Sale',
                'description' => 'Up to 40% off',
                'button_text' => 'Shop now',
                'alt_text' => 'Summer sale banner',
            ]],
        ], $overrides);
    }
}
