<?php

namespace Modules\Core\Contracts\Gateways\Layout;

use InvalidArgumentException;

final readonly class LayoutTarget
{
    private function __construct(
        public LayoutOwner $owner,
        public ?int $languageId,
    ) {}

    public static function pageLanguage(int $pageId, int $languageId): self
    {
        if ($languageId < 1) {
            throw new InvalidArgumentException('Layout language id must be at least 1.');
        }

        return new self(LayoutOwner::page($pageId), $languageId);
    }

    public static function template(int $templateId): self
    {
        return new self(LayoutOwner::template($templateId), null);
    }

    /** E3: a store's page-type layout (product/category), language-scoped like a page. */
    public static function pageTypeLanguage(int $pageTypeId, int $languageId): self
    {
        if ($languageId < 1) {
            throw new InvalidArgumentException('Layout language id must be at least 1.');
        }

        return new self(LayoutOwner::pageType($pageTypeId), $languageId);
    }

    /** Theme composition: a block theme's region layout, language-scoped like a page type. */
    public static function themeLayoutLanguage(int $themeLayoutId, int $languageId): self
    {
        if ($languageId < 1) {
            throw new InvalidArgumentException('Layout language id must be at least 1.');
        }

        return new self(LayoutOwner::themeLayout($themeLayoutId), $languageId);
    }

    public function kind(): LayoutOwnerKind
    {
        return $this->owner->kind;
    }

    public function ownerId(): int
    {
        return $this->owner->id;
    }

    public function owner(): LayoutOwner
    {
        return $this->owner;
    }
}
