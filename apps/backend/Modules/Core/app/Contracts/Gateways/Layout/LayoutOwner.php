<?php

namespace Modules\Core\Contracts\Gateways\Layout;

use InvalidArgumentException;

final readonly class LayoutOwner
{
    private function __construct(
        public LayoutOwnerKind $kind,
        public int $id,
    ) {}

    public static function page(int $id): self
    {
        return new self(LayoutOwnerKind::Page, self::validId($id));
    }

    public static function template(int $id): self
    {
        return new self(LayoutOwnerKind::Template, self::validId($id));
    }

    public static function pageType(int $id): self
    {
        return new self(LayoutOwnerKind::PageType, self::validId($id));
    }

    /** Theme composition: a block theme's region layout owner. */
    public static function themeLayout(int $id): self
    {
        return new self(LayoutOwnerKind::ThemeLayout, self::validId($id));
    }

    private static function validId(int $id): int
    {
        if ($id < 1) {
            throw new InvalidArgumentException('Layout owner id must be at least 1.');
        }

        return $id;
    }
}
