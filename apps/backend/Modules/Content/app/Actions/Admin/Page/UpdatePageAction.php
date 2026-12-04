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

class UpdatePageAction
{
    use FiltersPageSeoTrait;

    public function __construct(private readonly MediaGatewayInterface $media) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function handle(string $id, array $data): Page
    {
        $record = Page::query()->findOrFail($id);

        $record = MediaReferenceLocks::forIds(
            $this->media,
            [
                $record->{PageSchema::IMAGE_MEDIA_ID},
                $data[PageSchema::IMAGE_MEDIA_ID] ?? null,
            ],
            fn (): Page => $this->update($record, $data),
        );

        return $record->load(PageSchema::RES_TRANSLATIONS, PageSchema::RES_SEO);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function update(Page $record, array $data): Page
    {
        return DB::transaction(function () use ($record, $data): Page {
            $record->update([
                PageSchema::STATUS => $data[PageSchema::STATUS],
                PageSchema::IMAGE_MEDIA_ID => $data[PageSchema::IMAGE_MEDIA_ID] ?? null,
                PageSchema::IMAGE_URL => $data[PageSchema::IMAGE_URL] ?? null,
            ]);

            $record->translations()->delete();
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

            $record->seo()->delete();
            foreach ($this->filterPageSeo($data[PageSchema::RES_SEO] ?? []) as $seo) {
                $record->seo()->create($seo);
            }

            return $record;
        });
    }
}
