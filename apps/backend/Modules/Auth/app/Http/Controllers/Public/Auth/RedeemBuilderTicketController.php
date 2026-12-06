<?php

namespace Modules\Auth\Http\Controllers\Public\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Auth\Actions\Public\Auth\RedeemBuilderTicketAction;
use Modules\Auth\Exceptions\AuthException;
use Modules\Auth\Http\Requests\Public\Auth\RedeemBuilderTicketRequest;
use Modules\Auth\Transformers\Public\Auth\SignInResource;

/**
 * The builder app's half of the SSO handoff (E2): a valid ticket yields
 * the same SignInResource envelope a password sign-in produces, so the
 * builder's session bootstrap is a drop-in for its sign-in flow.
 *
 * @throws AuthException on every rejection path
 */
class RedeemBuilderTicketController extends Controller
{
    public function __invoke(RedeemBuilderTicketRequest $request, RedeemBuilderTicketAction $action): JsonResponse
    {
        $result = $action->handle(
            (string) $request->validated()['ticket'],
        );

        return SignInResource::make($result)
            ->response();
    }
}
