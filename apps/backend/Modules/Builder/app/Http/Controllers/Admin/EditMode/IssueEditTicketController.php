<?php

namespace Modules\Builder\Http\Controllers\Admin\EditMode;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Auth\Models\User;
use Modules\Builder\Support\EditMode\EditTicketService;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Core\Utils\Auth;

/**
 * Mints the one-time ticket the builder hands to the storefront for
 * live editing (Phase 3A). Issued for the authenticated builder user
 * under the session's active store; permission
 * `builder.admin.edit-mode.ticket.create` (derived from the route
 * name, like the builder SSO ticket's `auth.admin.*` coverage).
 */
class IssueEditTicketController extends Controller
{
    public function __construct(
        private readonly EditTicketService $tickets,
        private readonly TenantContext $tenancy,
    ) {}

    public function __invoke(): JsonResponse
    {
        $user = Auth::user();
        if (! $user instanceof User) {
            abort(401);
        }

        $issued = $this->tickets->issue(
            (int) $user->getKey(),
            (int) $this->tenancy->tenantId(),
        );

        return response()->json([
            'data' => $issued,
        ]);
    }
}
