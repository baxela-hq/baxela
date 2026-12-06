<?php

namespace Modules\Core\Contracts\Gateways\Builder;

use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;

/**
 * Template read under lock (plan §6.3), implemented by the Builder
 * module. Requires an open transaction.
 */
interface TemplateGatewayInterface
{
    /** Null when the template does not exist or was never saved. */
    public function lockDocument(int $templateId): ?LayoutDocument;
}
