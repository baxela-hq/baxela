<?php

namespace Modules\Content\Http\Controllers\Admin\PostComment;

use App\Http\Controllers\Controller;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Modules\Content\Actions\Admin\PostComment\ListPostCommentAction;
use Modules\Content\Actions\Admin\PostComment\ListPostCommentFilterOptionsAction;
use Modules\Content\Transformers\Admin\PostComment\PostCommentResource;

class ListPostCommentController extends Controller
{
    public function __construct(
        protected ListPostCommentAction $action,
        protected ListPostCommentFilterOptionsAction $filterOptionsAction,
    ) {}

    public function __invoke(): AnonymousResourceCollection
    {
        return PostCommentResource::collection($this->action->handle())
            ->additional([
                'filter_options' => $this->filterOptionsAction->handle(),
            ]);
    }
}
