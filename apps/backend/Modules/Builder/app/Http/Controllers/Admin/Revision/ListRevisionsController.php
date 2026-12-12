<?php

namespace Modules\Builder\Http\Controllers\Admin\Revision;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Builder\Actions\Admin\Revision\ListRevisionsAction;
use Modules\Builder\Http\Requests\Admin\Revision\ListRevisionsRequest;

/** Revision list for the History panel (Phase 4E). */
class ListRevisionsController extends Controller
{
    public function __invoke(ListRevisionsRequest $request, ListRevisionsAction $action): JsonResponse
    {
        $result = $action->handle($request->validated());

        return response()->json([
            'data' => $result,
        ]);
    }
}
