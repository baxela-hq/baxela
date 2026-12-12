<?php

namespace Modules\Builder\Actions\Admin\Revision;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Modules\Builder\Models\BuilderDocument;
use Modules\Builder\Models\BuilderPageType;
use Modules\Builder\Models\BuilderThemeLayout;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Builder\Schemas\BuilderPageType\BuilderPageTypeSchema;
use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwnerKind;
use Modules\Core\Schemas\Language\LanguageSchema;

/**
 * Resolves the builder document behind a revision-history locator
 * (Phase 4E): the editor target descriptors the History panel builds
 * from its EditorTarget. Unknown languages 404 like the layout
 * actions; never-saved owners resolve to no document (empty list).
 */
class RevisionDocumentResolver
{
    public function __construct(protected CoreGatewayInterface $core) {}

    /** An active store language id for the code, else 404. */
    public function resolveLanguageId(string $code): int
    {
        foreach ($this->core->getActiveLanguages() as $language) {
            if ($language->{LanguageSchema::CODE} === $code) {
                return (int) $language->getKey();
            }
        }

        throw new ModelNotFoundException('Language not found.');
    }

    /**
     * @param  array{kind: string, page_id?: int|string|null, type?: string|null, theme?: string|null, region?: string|null, owner_id?: int|string|null, language?: string|null}  $params
     */
    public function documentFor(array $params): ?BuilderDocument
    {
        $kind = LayoutOwnerKind::tryFrom((string) $params['kind']);

        if ($kind === null) {
            throw new ModelNotFoundException('Unknown revision owner kind.');
        }

        $languageId = null;
        $ownerId = null;

        match ($kind) {
            LayoutOwnerKind::Page => $ownerId = (int) ($params['page_id'] ?? 0),
            LayoutOwnerKind::PageType => $ownerId = $this->pageTypeOwnerId((string) ($params['type'] ?? '')),
            LayoutOwnerKind::ThemeLayout => $ownerId = $this->themeLayoutOwnerId(
                (string) ($params['theme'] ?? ''),
                (string) ($params['region'] ?? ''),
            ),
            LayoutOwnerKind::Template => $ownerId = (int) ($params['owner_id'] ?? 0),
        };

        if ($ownerId === null) {
            return null;
        }

        if ($kind !== LayoutOwnerKind::Template) {
            $languageId = $this->resolveLanguageId((string) ($params['language'] ?? ''));
        }

        $query = BuilderDocument::query()
            ->where(BuilderDocumentSchema::OWNER_TYPE, $kind)
            ->where(BuilderDocumentSchema::OWNER_ID, $ownerId);

        if ($kind === LayoutOwnerKind::Template) {
            $query->whereNull(BuilderDocumentSchema::LANGUAGE_ID);
        } else {
            $query->where(BuilderDocumentSchema::LANGUAGE_ID, $languageId);
        }

        return $query->first();
    }

    private function pageTypeOwnerId(string $type): ?int
    {
        if ($type === '' || ! BuilderPageType::isKnownType($type)) {
            throw new ModelNotFoundException('Unknown page type.');
        }

        $row = BuilderPageType::query()
            ->where(BuilderPageTypeSchema::TYPE, $type)
            ->first();

        return $row === null ? null : (int) $row->getKey();
    }

    private function themeLayoutOwnerId(string $theme, string $region): ?int
    {
        $row = BuilderThemeLayout::query()
            ->where(BuilderThemeLayoutSchema::THEME, $theme)
            ->where(BuilderThemeLayoutSchema::REGION, $region)
            ->first();

        return $row === null ? null : (int) $row->getKey();
    }
}
