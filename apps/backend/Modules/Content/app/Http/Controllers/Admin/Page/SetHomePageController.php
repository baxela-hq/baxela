<?php

namespace Modules\Content\Http\Controllers\Admin\Page;

use App\Http\Controllers\Controller;
use Modules\Content\Actions\Admin\Page\SetHomePageAction;
use Modules\Content\Http\Requests\Admin\Page\PageHomeRequest;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Transformers\Admin\Page\PageResource;

class SetHomePageController extends Controller
{
    public function __construct(private readonly SetHomePageAction $action) {}

    public function __invoke(string $id, PageHomeRequest $request): PageResource
    {
        $isHome = (bool) $request->validated()[PageSchema::IS_HOME];

        return new PageResource($this->action->handle($id, $isHome));
    }
}
