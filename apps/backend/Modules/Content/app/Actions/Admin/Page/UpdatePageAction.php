<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Support\Facades\DB;
use Modules\Content\Models\Page;
use Modules\Content\Models\PageTranslation;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageTranslationSchema as PTSchema;
use Modules\Core\Support\Slug;

class UpdatePageAction
{
    use FiltersPageSeoTrait;

    public function handle(string $id, array $data): Page
    {
        $record = DB::transaction(function () use ($id, $data): Page {
            $record = Page::query()->findOrFail($id);
            $body = [
                PageSchema::STATUS => $data[PageSchema::STATUS],
            ];
            $record->update($body);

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

        return $record->load(PageSchema::RES_TRANSLATIONS, PageSchema::RES_SEO);
    }
}
