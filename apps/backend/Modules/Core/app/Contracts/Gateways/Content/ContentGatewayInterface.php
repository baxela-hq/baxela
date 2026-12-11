<?php

namespace Modules\Core\Contracts\Gateways\Content;

use Modules\Core\Contracts\Gateways\Content\DTOs\LockedPageLayout;

/**
 * Content's cross-module contract for the layout validator
 * (plan §6.1). The page-layout lock method joins this contract in
 * Step A2.
 */
interface ContentGatewayInterface
{
    /**
     * Whether a post category with this slug exists in the current
     * store (any language; a layout's slug is language-specific).
     */
    public function postCategorySlugExists(string $slug): bool;

    /**
     * Locks the page row FOR UPDATE, checks the translation exists and
     * returns the current revision and document (or null). Requires an
     * open transaction (plan §6.3); a missing page or translation
     * raises ModelNotFoundException.
     */
    public function lockPageLayout(int $pageId, int $languageId): LockedPageLayout;

    /**
     * Every CMS page in the current store with its translations
     * (id/title/slug per language) — the builder site-pages overview's
     * Pages group. Pages and translations are id-ordered; `language`
     * is the translation's language code, or null when the language id
     * no longer resolves.
     *
     * @return list<array{id: int, translations: list<array{language_id: int, language: string|null, title: string, slug: string}>}>
     */
    public function listPagesWithTranslations(): array;
}
