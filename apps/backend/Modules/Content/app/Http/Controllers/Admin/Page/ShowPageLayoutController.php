<?php

namespace Modules\Content\Http\Controllers\Admin\Page;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Content\Actions\Admin\Page\ShowPageLayoutAction;
use Modules\Content\Transformers\Admin\Page\PageLayoutResource;

class ShowPageLayoutController extends Controller
{
    public function __construct(private readonly ShowPageLayoutAction $action) {}

    public function __invoke(string $id, string $language, Request $request): PageLayoutResource
    {
        return new PageLayoutResource($this->action->handle((int) $id, $language));
    }
}
