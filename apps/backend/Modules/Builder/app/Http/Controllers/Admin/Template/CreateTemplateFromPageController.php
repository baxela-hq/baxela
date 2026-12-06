<?php

namespace Modules\Builder\Http\Controllers\Admin\Template;

use App\Http\Controllers\Controller;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\Builder\Actions\Admin\Template\CreateTemplateFromPageAction;
use Modules\Builder\Transformers\Admin\Template\TemplateResource;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\Layout\LayoutRequestDecoder;
use Symfony\Component\HttpFoundation\Response;

class CreateTemplateFromPageController extends Controller
{
    public function __construct(
        private readonly CreateTemplateFromPageAction $action,
        private readonly LayoutRequestDecoder $decoder,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        // Creating a template from a page reads the page layout
        // (plan §8.3): the route permission covers templates, this
        // check covers the page.
        if (! $request->user()?->can('content.admin.pages.layout.show')) {
            throw new AuthorizationException;
        }

        $envelope = $this->decoder->envelope($request);

        $name = $envelope->name ?? null;
        if (! is_string($name) || trim($name) === '') {
            throw InvalidLayoutException::single('request.name');
        }

        $pageId = $envelope->page_id ?? null;
        $pageIdInt = is_int($pageId) ? $pageId
            : (is_float($pageId) && is_finite($pageId) && floor($pageId) === $pageId ? (int) $pageId : null);
        if ($pageIdInt === null || $pageIdInt < 1) {
            throw InvalidLayoutException::single('request.page_id');
        }

        $language = $envelope->language ?? null;
        if (! is_string($language) || trim($language) === '') {
            throw InvalidLayoutException::single('request.language');
        }

        $thumb = $envelope->thumbnail_media_id ?? null;
        $thumbInt = is_int($thumb) ? $thumb
            : (is_float($thumb) && is_finite($thumb) && floor($thumb) === $thumb ? (int) $thumb : null);
        if ($thumb !== null && ($thumbInt === null || $thumbInt < 1)) {
            throw InvalidLayoutException::single('request.thumbnail_media_id');
        }

        $payload = $this->action->handle($name, $thumbInt, $pageIdInt, $language);

        return (new TemplateResource($payload))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }
}
