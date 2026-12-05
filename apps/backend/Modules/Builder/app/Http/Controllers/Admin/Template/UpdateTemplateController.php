<?php

namespace Modules\Builder\Http\Controllers\Admin\Template;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Builder\Actions\Admin\Template\UpdateTemplateAction;
use Modules\Builder\Transformers\Admin\Template\TemplateResource;
use Modules\Core\Support\Layout\LayoutRequestDecoder;

class UpdateTemplateController extends Controller
{
    use TemplateEnvelope;

    public function __construct(
        private readonly UpdateTemplateAction $action,
        private readonly LayoutRequestDecoder $decoder,
    ) {}

    public function __invoke(string $id, Request $request): TemplateResource
    {
        $envelope = $this->decoder->envelope($request);
        $members = self::membersFrom($envelope, isCreate: false);
        $document = $this->decoder->document($envelope);

        $payload = $this->action->handle(
            (int) $id,
            $members['name'],
            $members['status'],
            $members['thumbnailMediaId'],
            $document,
            (int) $members['revision']
        );

        return new TemplateResource($payload);
    }
}
