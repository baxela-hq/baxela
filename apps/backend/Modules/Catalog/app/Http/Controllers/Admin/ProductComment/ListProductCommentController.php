<?php

namespace Modules\Catalog\Http\Controllers\Admin\ProductComment;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Modules\Catalog\Actions\Admin\ProductComment\ListProductCommentAction;
use Modules\Catalog\Actions\Admin\ProductComment\ListProductCommentFilterOptionsAction;
use Modules\Catalog\Transformers\Admin\ProductComment\ProductCommentResource;

class ListProductCommentController extends Controller
{
    public function __construct(
        protected ListProductCommentAction $action,
        protected ListProductCommentFilterOptionsAction $filterOptionsAction,
    ) {}

    public function __invoke(Request $request): AnonymousResourceCollection
    {
        return ProductCommentResource::collection($this->action->handle())
            ->additional([
                'filter_options' => $this->filterOptionsAction->handle(),
            ]);
    }
}
