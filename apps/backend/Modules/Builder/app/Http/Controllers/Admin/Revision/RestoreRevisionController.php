<?php

namespace Modules\Builder\Http\Controllers\Admin\Revision;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Builder\Actions\Admin\Revision\RestoreRevisionAction;

/**
 * Restore a revision as a new validated revision (Phase 4E) — the
 * snapshot itself is never rewritten.
 */
class RestoreRevisionController extends Controller
{
    public function __invoke(int $id, RestoreRevisionAction $action): JsonResponse
    {
        $result = $action->handle($id);

        return response()->json([
            'data' => $result,
        ]);
    }
}
