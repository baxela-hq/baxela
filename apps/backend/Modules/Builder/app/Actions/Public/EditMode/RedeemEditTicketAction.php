<?php

namespace Modules\Builder\Actions\Public\EditMode;

use Modules\Auth\Models\User;
use Modules\Auth\Schemas\User\UserSchema;
use Modules\Builder\Exceptions\EditModeException;
use Modules\Builder\Support\EditMode\EditTicketService;
use Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface;
use Modules\Core\Contracts\Gateways\Tenant\TenantGatewayInterface;
use Modules\Core\Support\Tenancy\TenantContext;

/**
 * Redeems a builder-minted edit ticket into a storefront edit session
 * (Phase 3A). The ticket is burned first, whatever happens next. The
 * store bound at mint time must be the store this request resolved
 * to (wrong-tenant redeems are rejected), and the minting user must
 * still be active and still earn that store — the same re-checks the
 * builder SSO redeem applies (RedeemBuilderTicketAction).
 */
class RedeemEditTicketAction
{
    public function __construct(
        protected EditTicketService $tickets,
        protected TenantContext $tenancy,
    ) {}

    /**
     * @return array{token: string, max_age: int}
     *
     * @throws EditModeException ticket invalid (all causes read alike)
     */
    public function handle(string $ticket): array
    {
        $payload = $this->tickets->consume($ticket);

        if ($payload === null) {
            throw EditModeException::ticketInvalid();
        }

        if ($payload['tenant_id'] !== (int) $this->tenancy->tenantId()) {
            throw EditModeException::ticketInvalid();
        }

        $user = User::query()->find($payload['user_id']);

        if ($user === null || ! $user->{UserSchema::IS_ACTIVE}) {
            throw EditModeException::ticketInvalid();
        }

        $stillEarned = app(AccessGatewayInterface::class)->isPlatformSuperAdmin($user)
            || app(TenantGatewayInterface::class)->isMembershipActive((int) $user->getKey(), $payload['tenant_id']);

        if (! $stillEarned) {
            throw EditModeException::ticketInvalid();
        }

        return $this->tickets->createSession(
            (int) $user->getKey(),
            $payload['tenant_id'],
        );
    }
}
