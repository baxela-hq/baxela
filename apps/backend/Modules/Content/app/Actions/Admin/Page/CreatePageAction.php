<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Support\Facades\DB;
use Modules\Content\Models\Page;
use Modules\Content\Models\PageTranslation;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageTranslationSchema as PTSchema;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;
use Modules\Core\Support\Slug;

class CreatePageAction
{
    use FiltersPageSeoTrait;

    public function __construct(private readonly MediaGatewayInterface $media) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function handle(array $data): Page
    {
        $record = MediaReferenceLocks::forIds(
            $this->media,
            [$data[PageSchema::IMAGE_MEDIA_ID] ?? null],
            fn (): Page => $this->create($data),
        );

        $record = $record->refresh();

        return $record->load(PageSchema::RES_TRANSLATIONS, PageSchema::RES_SEO);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function create(array $data): Page
    {
        return DB::transaction(function () use ($data): Page {
            $record = Page::query()->create([
                PageSchema::STATUS => $data[PageSchema::STATUS],
                PageSchema::IMAGE_MEDIA_ID => $data[PageSchema::IMAGE_MEDIA_ID] ?? null,
                PageSchema::IMAGE_URL => $data[PageSchema::IMAGE_URL] ?? null,
            ]);

            $translations = $data[PageSchema::RES_TRANSLATIONS];
            foreach ($translations as $translation) {
                $translation[PTSchema::SLUG] = Slug::unique(
                    $translation[PTSchema::SLUG],
                    PageTranslation::class,
                    PTSchema::SLUG,
                    [PTSchema::LANGUAGE_ID => $translation[PTSchema::LANGUAGE_ID]],
                );
                $record->translations()->create($translation);
            }

            foreach ($this->filterPageSeo($data[PageSchema::RES_SEO] ?? []) as $seo) {
                $record->seo()->create($seo);
            }

            return $record;
        });
    }
}
