<?php

namespace Modules\Builder\Gateways;

use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Core\Contracts\Gateways\Builder\TemplateGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Support\Layout\Exceptions\LayoutTransactionRequiredException;

class TemplateGateway implements TemplateGatewayInterface
{
    public function __construct(private readonly LayoutGatewayInterface $layouts) {}

    public function lockDocument(int $templateId): ?LayoutDocument
    {
        if (DB::transactionLevel() < 1) {
            throw new LayoutTransactionRequiredException('Locks require an open transaction.');
        }

        $template = BuilderTemplate::query()->lockForUpdate()->find($templateId);
        if ($template === null) {
            return null;
        }

        return $this->layouts->find(LayoutTarget::template($templateId));
    }
}
