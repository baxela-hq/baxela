<?php

namespace Modules\Builder\Http\Controllers\Admin\Template;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\Builder\Actions\Admin\Template\CreateTemplateAction;
use Modules\Builder\Transformers\Admin\Template\TemplateResource;
use Modules\Core\Support\Layout\LayoutRequestDecoder;
use Symfony\Component\HttpFoundation\Response;

class CreateTemplateController extends Controller
{
    use TemplateEnvelope;

    public function __construct(
        private readonly CreateTemplateAction $action,
        private readonly LayoutRequestDecoder $decoder,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        $envelope = $this->decoder->envelope($request);
        $members = self::membersFrom($envelope, isCreate: true);
        $document = $this->decoder->document($envelope);

        $payload = $this->action->handle(
            $members['name'],
            $members['status'],
            $members['thumbnailMediaId'],
            $document
        );

        return (new TemplateResource($payload))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }
}
