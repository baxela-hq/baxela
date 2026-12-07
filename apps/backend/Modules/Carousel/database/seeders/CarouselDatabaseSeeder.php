<?php

namespace Modules\Carousel\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Lang;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Models\CarouselSlideTranslation;
use Modules\Carousel\Models\CarouselTranslation;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Carousel\Schemas\Carousel\CarouselTranslationSchema as CTSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTargetEnum;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema as CSTSchema;
use Modules\Carousel\Schemas\Module;
use Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Schemas\Language\LanguageSchema;
use Modules\Tenant\Database\Seeders\Concerns\SeedsDefaultTenant;

/**
 * Idempotent demo seed, deliberately unlike Menu's wipe-and-recreate:
 * carousel content is merchant-edited, so a re-run must never delete or
 * overwrite it (docs/plans/carousel.md §9). The carousel and its
 * translations are firstOrCreate'd by slug/language, and the three demo
 * slides are only seeded into a carousel that has none yet — an
 * administrator-added slide freezes the set.
 */
class CarouselDatabaseSeeder extends Seeder
{
    use SeedsDefaultTenant;

    private CoreGatewayInterface $coreGateway;

    private MediaGatewayInterface $mediaGateway;

    /** Explicit media owner for unattended seeding (K6). */
    private int $actorId;

    /** @var array<string, int|null> */
    private array $languageIds = [];

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->inDefaultTenant(function (): void {
            $this->coreGateway = App::make(CoreGatewayInterface::class);
            $this->mediaGateway = App::make(MediaGatewayInterface::class);
            $ids = app(AccessGatewayInterface::class)->adminUserIds();
            $this->actorId = $ids[0] ?? throw new \RuntimeException('Seeded media needs an existing staff actor.');

            $moduleKey = Module::NAME_LOWER.'::seeder';

            $langs = $this->coreGateway->getActiveLanguages()->pluck(LanguageSchema::CODE)->toArray();
            $masterLang = in_array('en', $langs, true) ? 'en' : ($langs[0] ?? 'en');

            /** @var array<string, non-empty-array<string, array<string, mixed>>> $data */
            $data = [];
            foreach ($langs as $lang) {
                // Lang::get() never returns null — an unmatched JSON key
                // can come back as a string, so guard on the type instead.
                $loaded = Lang::get($moduleKey, [], $lang);
                $data[$lang] = is_array($loaded) ? $loaded : [];
            }

            foreach (array_keys($data[$masterLang] ?? []) as $slug) {
                $this->seedCarousel((string) $slug, $data, $langs, $masterLang);
            }
        });
    }

    /**
     * @param  array<string, array<string, array<string, mixed>>>  $data  lang => seeder payload
     * @param  array<int, string>  $langs
     */
    private function seedCarousel(string $slug, array $data, array $langs, string $masterLang): void
    {
        $carousel = Carousel::query()->firstOrCreate(
            [CarouselSchema::SLUG => $slug],
            [CarouselSchema::IS_ACTIVE => true],
        );

        foreach ($langs as $lang) {
            $node = $data[$lang][$slug] ?? null;
            if ($node === null) {
                continue;
            }

            CarouselTranslation::query()->firstOrCreate(
                [
                    CTSchema::CAROUSEL_ID => $carousel->getKey(),
                    CTSchema::LANGUAGE_ID => $this->languageId($lang),
                ],
                [
                    CTSchema::TITLE => $node['title'] ?? $data[$masterLang][$slug]['title'],
                    CTSchema::DESCRIPTION => $node['description']
                        ?? $data[$masterLang][$slug]['description']
                        ?? null,
                ],
            );
        }

        // Demo slides only into an empty carousel: never delete, never
        // reposition, never touch administrator-added slides.
        $hasSlides = CarouselSlide::query()
            ->where(CarouselSlideSchema::CAROUSEL_ID, $carousel->getKey())
            ->exists();
        if ($hasSlides) {
            return;
        }

        /** @var array<string, array<string, mixed>> $masterSlides */
        $masterSlides = $data[$masterLang][$slug]['slides'] ?? [];

        $position = 1;
        foreach ($masterSlides as $key => $slideData) {
            $image = $this->imageFor((string) $key, $slideData['image'] ?? null);
            if ($image === null) {
                // A missing seed asset skips its slide rather than writing
                // a reference the schema cannot hold.
                continue;
            }

            $slide = CarouselSlide::query()->create([
                CarouselSlideSchema::CAROUSEL_ID => $carousel->getKey(),
                CarouselSlideSchema::POSITION => $position++,
                CarouselSlideSchema::IS_ACTIVE => true,
                CarouselSlideSchema::IMAGE_MEDIA_ID => (int) $image->id,
                CarouselSlideSchema::IMAGE_URL => $image->path ?? $image->url,
                CarouselSlideSchema::URL => $slideData['url'] ?? null,
                CarouselSlideSchema::TARGET => isset($slideData['target'])
                    ? CarouselSlideTargetEnum::from((string) $slideData['target'])
                    : null,
            ]);

            foreach ($langs as $lang) {
                $text = $data[$lang][$slug]['slides'][$key]
                    ?? $data[$masterLang][$slug]['slides'][$key]
                    ?? [];

                CarouselSlideTranslation::query()->create([
                    CSTSchema::SLIDE_ID => $slide->getKey(),
                    CSTSchema::LANGUAGE_ID => $this->languageId($lang),
                    CSTSchema::TITLE => $text['title'] ?? $masterSlides[$key]['title'],
                    CSTSchema::DESCRIPTION => $text['description'] ?? null,
                    CSTSchema::BUTTON_TEXT => $text['button_text'] ?? null,
                    CSTSchema::ALT_TEXT => $text['alt_text'] ?? null,
                ]);
            }
        }
    }

    /**
     * Publish the demo slide image on the public disk and return its media
     * record. Images live next to this seeder, keyed by slide — seeding
     * stays reproducible without network access, and upsertLocal is
     * idempotent by target path.
     */
    private function imageFor(string $key, ?string $file): ?object
    {
        if ($file === null) {
            return null;
        }

        $source = __DIR__.'/media/carousels/'.$file;

        if (! file_exists($source)) {
            return null;
        }

        return $this->mediaGateway->upsertLocal(
            $source,
            'carousel/'.basename($source),
            null,
            $this->actorId,
        );
    }

    private function languageId(string $code): ?int
    {
        if (! array_key_exists($code, $this->languageIds)) {
            $this->languageIds[$code] = $this->coreGateway->getLanguageIdByCode($code);
        }

        return $this->languageIds[$code];
    }
}
