<?php

namespace Modules\Builder\Http\Controllers\Public\EditMode;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Builder\Actions\Public\EditMode\VerifyEditSessionAction;
use Modules\Builder\Http\Requests\Public\EditMode\VerifyEditSessionRequest;

/**
 * Verifies a storefront edit-session token (Phase 3A), called by the
 * storefront server per edit-mode page load — never cached across
 * requests. Always answers 200 with `valid` (fail-closed reads
 * invalid); only a store outage answers 503.
 */
class VerifyEditSessionController extends Controller
{
    public function __invoke(VerifyEditSessionRequest $request, VerifyEditSessionAction $action): JsonResponse
    {
        $result = $action->handle($request->validated()['token']);

        return response()->json([
            'data' => $result,
        ]);
    }
}
