<?php

namespace Modules\Content\Actions\Admin\Page;

use Modules\Content\Schemas\Page\PageSeoTranslationSchema;

trait FiltersPageSeoTrait
{
    /**
     * Forms always submit one seo item per language; only items with at
     * least one filled field become rows, and empty strings are stored
     * as null.
     *
     * @param  list<array<string, mixed>>  $items
     * @return list<array<string, mixed>>
     */
    private function filterPageSeo(array $items): array
    {
        $fields = [
            PageSeoTranslationSchema::META_TITLE,
            PageSeoTranslationSchema::META_DESCRIPTION,
            PageSeoTranslationSchema::OPEN_GRAPH_TITLE,
            PageSeoTranslationSchema::OPEN_GRAPH_DESCRIPTION,
        ];

        return collect($items)
            ->map(function (array $item) use ($fields) {
                foreach ($fields as $field) {
                    $item[$field] = ($item[$field] ?? null) === '' ? null : $item[$field] ?? null;
                }

                return $item;
            })
            ->filter(function (array $item) use ($fields) {
                foreach ($fields as $field) {
                    if ($item[$field] !== null) {
                        return true;
                    }
                }

                return false;
            })
            ->values()
            ->all();
    }
}
