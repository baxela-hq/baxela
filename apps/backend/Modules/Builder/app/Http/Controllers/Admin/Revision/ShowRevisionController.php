<?php

namespace Modules\Builder\Http\Controllers\Admin\Revision;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Builder\Actions\Admin\Revision\ShowRevisionAction;

/** One revision snapshot for the History preview (Phase 4E). */
class ShowRevisionController extends Controller
{
    public function __invoke(int $id, ShowRevisionAction $action): JsonResponse
    {
        $result = $action->handle($id);

        return response()->json([
            'data' => $result,
        ]);
    }
}
