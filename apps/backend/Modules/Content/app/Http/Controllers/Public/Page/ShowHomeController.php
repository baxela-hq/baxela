<?php

namespace Modules\Content\Http\Controllers\Public\Page;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Content\Actions\Public\Page\ShowHomeAction;
use Modules\Content\Transformers\Public\Page\PageResource;

class ShowHomeController extends Controller
{
    public function __construct(protected ShowHomeAction $action) {}

    /**
     * The store's home page (E1): the designated page served through
     * the same resource as every other public page, so the layout and
     * media ride along. When nothing resolves — no designation, the
     * page unpublished, or no translation at all — the stable
     * `home_not_set` code tells the storefront to render its coded
     * homepage.
     */
    public function __invoke(Request $request): JsonResource|JsonResponse
    {
        $page = $this->action->handle();

        if ($page === null) {
            return response()->json(['code' => 'home_not_set'], 404);
        }

        return PageResource::make($page);
    }
}
