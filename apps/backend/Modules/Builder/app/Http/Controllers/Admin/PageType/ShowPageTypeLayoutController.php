<?php

namespace Modules\Builder\Http\Controllers\Admin\PageType;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Builder\Actions\Admin\PageType\ShowPageTypeLayoutAction;
use Modules\Content\Transformers\Admin\Page\PageLayoutResource;

/**
 * E3: the page editor's GET for a page type — the response shape is
 * deliberately identical to a page layout (revision/layout/media), so
 * the builder editor consumes both without branching.
 */
class ShowPageTypeLayoutController extends Controller
{
    public function __construct(private readonly ShowPageTypeLayoutAction $action) {}

    public function __invoke(string $type, string $language, Request $request): PageLayoutResource
    {
        return new PageLayoutResource($this->action->handle($type, $language));
    }
}
