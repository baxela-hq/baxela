<?php

namespace Modules\Core\Contracts\Gateways\Layout;

use stdClass;

final readonly class LayoutBlock
{
    public function __construct(
        public string $id,
        public string $type,
        public int $schemaVersion,
        public stdClass $props,
    ) {}
}
