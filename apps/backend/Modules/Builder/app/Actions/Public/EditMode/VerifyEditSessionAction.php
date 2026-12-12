<?php

namespace Modules\Builder\Actions\Public\EditMode;

use Modules\Builder\Support\EditMode\EditTicketService;
use Modules\Core\Support\Tenancy\TenantContext;

/**
 * Verifies a storefront edit-session token for the store this request
 * resolved to (Phase 3A). Read-only: sessions are not consumed by
 * verification. Unknown, expired, and wrong-tenant tokens all answer
 * `valid: false` — the storefront fails closed to the normal page.
 */
class VerifyEditSessionAction
{
    public function __construct(
        protected EditTicketService $tickets,
        protected TenantContext $tenancy,
    ) {}

    /** @return array{valid: bool, user_id: int|null} */
    public function handle(string $token): array
    {
        $payload = $this->tickets->verify($token);

        if ($payload === null || $payload['tenant_id'] !== (int) $this->tenancy->tenantId()) {
            return ['valid' => false, 'user_id' => null];
        }

        return ['valid' => true, 'user_id' => $payload['user_id']];
    }
}
