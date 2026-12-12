<?php

namespace Modules\Builder\Http\Controllers\Public\EditMode;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Builder\Actions\Public\EditMode\RedeemEditTicketAction;
use Modules\Builder\Http\Requests\Public\EditMode\RedeemEditTicketRequest;

/**
 * Redeems an edit ticket into a storefront edit session (Phase 3A).
 * The storefront's redeem route handler calls this server-side and
 * sets the session token as the httpOnly edit cookie; the token
 * itself never reaches browser JavaScript.
 */
class RedeemEditTicketController extends Controller
{
    public function __invoke(RedeemEditTicketRequest $request, RedeemEditTicketAction $action): JsonResponse
    {
        $session = $action->handle($request->validated()['ticket']);

        return response()->json([
            'data' => [
                'edit_cookie' => $session['token'],
                'max_age' => $session['max_age'],
            ],
        ]);
    }
}
