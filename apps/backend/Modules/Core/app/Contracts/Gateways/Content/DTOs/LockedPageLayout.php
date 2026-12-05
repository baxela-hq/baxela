<?php

namespace Modules\Core\Contracts\Gateways\Content\DTOs;

use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;

final readonly class LockedPageLayout
{
    public function __construct(
        public int $revision,
        public ?LayoutDocument $document,
    ) {}
}
