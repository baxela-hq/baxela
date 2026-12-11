<?php

namespace Modules\Content\Gateways;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Modules\Content\Models\Page;
use Modules\Content\Models\PageTranslation;
use Modules\Content\Models\PostCategoryTranslation;
use Modules\Content\Schemas\Page\PageTranslationSchema;
use Modules\Content\Schemas\PostCategory\PostCategoryTranslationSchema;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Content\DTOs\LockedPageLayout;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Models\Language;
use Modules\Core\Support\Layout\Exceptions\LayoutTransactionRequiredException;

class ContentGateway implements ContentGatewayInterface
{
    public function lockPageLayout(int $pageId, int $languageId): LockedPageLayout
    {
        if (DB::transactionLevel() < 1) {
            throw new LayoutTransactionRequiredException('Locks require an open transaction.');
        }

        Page::query()->lockForUpdate()->findOrFail($pageId);

        $translation = PageTranslation::query()
            ->where(PageTranslationSchema::PAGE_ID, $pageId)
            ->where(PageTranslationSchema::LANGUAGE_ID, $languageId)
            ->first();
        if ($translation === null) {
            throw new ModelNotFoundException('Page translation not found.');
        }

        // Resolved lazily: LayoutGateway itself depends on this
        // gateway for binding existence probes (plan §3.4), so a
        // constructor cycle would never terminate.
        $document = app(LayoutGatewayInterface::class)->find(LayoutTarget::pageLanguage($pageId, $languageId));

        return new LockedPageLayout(
            revision: $document?->revision ?? 0,
            document: $document,
        );
    }

    public function listPagesWithTranslations(): array
    {
        $codesByLanguageId = Language::query()
            ->get()
            ->mapWithKeys(fn (Language $language): array => [(int) $language->getKey() => (string) $language->code])
            ->all();

        return Page::query()
            ->with('translations')
            ->orderBy('id')
            ->get()
            ->map(function (Page $page) use ($codesByLanguageId): array {
                return [
                    'id' => (int) $page->getKey(),
                    'translations' => $page->translations
                        ->sortBy(PageTranslationSchema::LANGUAGE_ID)
                        ->map(fn (PageTranslation $translation): array => [
                            'language_id' => (int) $translation->{PageTranslationSchema::LANGUAGE_ID},
                            'language' => $codesByLanguageId[(int) $translation->{PageTranslationSchema::LANGUAGE_ID}] ?? null,
                            'title' => (string) $translation->{PageTranslationSchema::TITLE},
                            'slug' => (string) $translation->{PageTranslationSchema::SLUG},
                        ])
                        ->values()
                        ->all(),
                ];
            })
            ->values()
            ->all();
    }

    public function postCategorySlugExists(string $slug): bool
    {
        return PostCategoryTranslation::query()
            ->where(PostCategoryTranslationSchema::SLUG, $slug)
            ->exists();
    }
}
