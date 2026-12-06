<?php

namespace Modules\Content\Http\Controllers\Admin\Page;

use App\Http\Controllers\Controller;
use Modules\Content\Actions\Admin\Page\UpdatePageStatusAction;
use Modules\Content\Http\Requests\Admin\Page\PageStatusRequest;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageStatusEnum;
use Modules\Content\Transformers\Admin\Page\PageResource;

class UpdatePageStatusController extends Controller
{
    public function __construct(private readonly UpdatePageStatusAction $action) {}

    public function __invoke(string $id, PageStatusRequest $request): PageResource
    {
        $status = PageStatusEnum::from((string) $request->validated()[PageSchema::STATUS]);

        return new PageResource($this->action->handle($id, $status));
    }
}
