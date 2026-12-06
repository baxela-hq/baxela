<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Support\Facades\DB;
use Modules\Content\Models\Page;
use Modules\Content\Models\PageTranslation;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageTranslationSchema as PTSchema;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;
use Modules\Core\Support\Slug;

class UpdatePageAction
{
    use FiltersPageSeoTrait;

    public function __construct(
        private readonly MediaGatewayInterface $media,
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
    ) {}

    /**
     * Re-ordered under the one lock order (plan §5.1, §5.2): the page
     * row is locked first; the featured image change and the layouts
     * of removed languages go through the reference-change rule in
     * one sorted lock set.
     *
     * @param  array<string, mixed>  $data
     */
    public function handle(string $id, array $data): Page
    {
        return DB::transaction(function () use ($id, $data): Page {
            $record = Page::query()->lockForUpdate()->findOrFail($id);

            // Home designation (E1): exactly one home per store. The
            // previous designation is cleared before this row is set,
            // inside the same transaction, so the partial unique index
            // never sees two homes.
            $isHome = array_key_exists(PageSchema::IS_HOME, $data)
                ? (bool) $data[PageSchema::IS_HOME]
                : (bool) $record->{PageSchema::IS_HOME};
            if ($isHome) {
                Page::query()
                    ->where(PageSchema::IS_HOME, true)
                    ->whereKeyNot($record->getKey())
                    ->update([PageSchema::IS_HOME => null]);
            }

            $submittedLanguageIds = collect($data[PageSchema::RES_TRANSLATIONS] ?? [])
                ->pluck(PTSchema::LANGUAGE_ID)
                ->map(fn ($languageId): int => (int) $languageId)
                ->all();

            /** @var list<int> $existingLanguageIds */
            $existingLanguageIds = $record->translations()
                ->pluck(PTSchema::LANGUAGE_ID)
                ->map(fn ($languageId): int => (int) $languageId)
                ->all();

            $removedLanguageIds = array_values(array_diff($existingLanguageIds, $submittedLanguageIds));

            $oldRefs = [];
            $currentFeatured = $record->{PageSchema::IMAGE_MEDIA_ID};
            if ($currentFeatured !== null) {
                $oldRefs[] = (int) $currentFeatured;
            }
            foreach ($removedLanguageIds as $languageId) {
                $document = $this->layouts->find(LayoutTarget::pageLanguage((int) $record->getKey(), $languageId));
                $oldRefs = array_merge($oldRefs, $this->mediaReferences->extract($document));
            }

            $newFeatured = $data[PageSchema::IMAGE_MEDIA_ID] ?? null;

            $updated = MediaReferenceLocks::forReferenceChange(
                $this->media,
                $oldRefs,
                $newFeatured !== null && $newFeatured !== '' ? [(int) $newFeatured] : [],
                function () use ($record, $data, $removedLanguageIds, $isHome): Page {
                    $record->update([
                        PageSchema::STATUS => $data[PageSchema::STATUS],
                        PageSchema::IS_HOME => $isHome ? true : null,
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

                    foreach ($removedLanguageIds as $languageId) {
                        $this->layouts->delete(LayoutTarget::pageLanguage((int) $record->getKey(), $languageId));
                    }

                    return $record;
                }
            );

            return $updated->load(PageSchema::RES_TRANSLATIONS, PageSchema::RES_SEO);
        });
    }
}
