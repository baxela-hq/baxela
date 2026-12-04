<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Support\Facades\DB;
use Modules\Content\Models\Page;
use Modules\Content\Models\PageTranslation;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageTranslationSchema as PTSchema;
use Modules\Core\Support\Slug;

class CreatePageAction
{
    use FiltersPageSeoTrait;

    public function handle(array $data): Page
    {
        $record = DB::transaction(function () use ($data): Page {
            $body = [
                PageSchema::STATUS => $data[PageSchema::STATUS],
            ];
            $record = Page::query()->create($body);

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

        $record = $record->refresh();

        return $record->load(PageSchema::RES_TRANSLATIONS, PageSchema::RES_SEO);
    }
}
