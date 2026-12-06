<?php

namespace Modules\Auth\Http\Controllers\Admin\Sso;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Auth\Models\User;
use Modules\Auth\Support\Sso\BuilderTicketService;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Core\Utils\Auth;

/**
 * Mints the one-time ticket the admin panel hands to the builder app
 * (E2). Issued for the authenticated user under the panel's active
 * store; permission `auth.admin.sso.builder-ticket` (the owner wildcard
 * `auth.admin.*` covers it) — the same authorization the panel needed
 * to see the pages list it embeds the editor for.
 */
class IssueBuilderTicketController extends Controller
{
    public function __construct(
        private readonly BuilderTicketService $tickets,
        private readonly TenantContext $tenancy,
    ) {}

    public function __invoke(): JsonResponse
    {
        $user = Auth::user();
        if (! $user instanceof User) {
            abort(401);
        }

        $issued = $this->tickets->issue(
            $user,
            (int) $this->tenancy->tenantId(),
        );

        return response()->json([
            'data' => $issued,
        ]);
    }
}
