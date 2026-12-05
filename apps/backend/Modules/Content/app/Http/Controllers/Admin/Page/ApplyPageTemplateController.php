<?php

namespace Modules\Content\Http\Controllers\Admin\Page;

use App\Http\Controllers\Controller;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Request;
use Modules\Content\Actions\Admin\Page\ApplyPageTemplateAction;
use Modules\Content\Transformers\Admin\Page\PageLayoutResource;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\Layout\LayoutRequestDecoder;

class ApplyPageTemplateController extends Controller
{
    public function __construct(
        private readonly ApplyPageTemplateAction $action,
        private readonly LayoutRequestDecoder $decoder,
    ) {}

    public function __invoke(string $id, string $language, Request $request): PageLayoutResource
    {
        // Applying a template reads it: the route permission covers the
        // page, this check covers the template (plan §8.3).
        if (! $request->user()?->can('builder.admin.templates.show')) {
            throw new AuthorizationException;
        }

        $envelope = $this->decoder->envelope($request);
        $revision = SavePageLayoutController::revisionFrom($envelope);

        $templateId = $envelope->template_id ?? null;
        $templateIdInt = is_int($templateId) ? $templateId
            : (is_float($templateId) && is_finite($templateId) && floor($templateId) === $templateId ? (int) $templateId : null);
        if ($templateIdInt === null || $templateIdInt < 1) {
            throw InvalidLayoutException::single('request.template_id');
        }

        return new PageLayoutResource(
            $this->action->handle((int) $id, $language, $templateIdInt, $revision)
        );
    }
}
