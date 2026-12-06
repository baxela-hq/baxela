<?php

namespace Modules\Auth\Actions\Public\Auth;

use Modules\Auth\Exceptions\AuthException;
use Modules\Auth\Models\User;
use Modules\Auth\Schemas\User\UserSchema;
use Modules\Auth\Support\Sso\BuilderTicketService;
use Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface;
use Modules\Core\Contracts\Gateways\Tenant\TenantGatewayInterface;

/**
 * Redeems an admin-minted SSO ticket (E2) into a full sign-in: the
 * authoritative completion sequence runs exactly as for a password
 * sign-in — is_active re-check under the user-row lock, lockout
 * boundary, device registration, one-token-per-device, sign-in events.
 *
 * The ticket proves the identity the ADMIN panel authenticated (2FA
 * included); that is why no second factor is challenged here. A ticket
 * is burned before any account work, whether the redeem then succeeds
 * or fails. The store bound at mint time must still be earned under the
 * same rule the admin routes enforce (AuthorizeTenantAccess §3.2):
 * active membership, or the platform super-admin bypass — a revoked
 * member cannot ride an old ticket.
 */
class RedeemBuilderTicketAction
{
    public function __construct(
        protected BuilderTicketService $tickets,
    ) {}

    /**
     * @return object{user: User, token: string, device_is_new: bool}
     *
     * @throws AuthException AUTH_SSO_TICKET_INVALID / AUTH_SSO_UNAVAILABLE
     */
    public function handle(string $ticket): object
    {
        $payload = $this->tickets->consume($ticket);

        if ($payload === null) {
            throw AuthException::ssoTicketInvalid();
        }

        $user = User::query()->find($payload['user_id']);

        if ($user === null || ! $user->{UserSchema::IS_ACTIVE}) {
            // The account vanished or was deactivated after the ticket
            // was minted. issueToken() re-checks is_active itself; this
            // earlier check avoids registering a device for a dead row.
            throw AuthException::ssoTicketInvalid();
        }

        $stillEarned = app(AccessGatewayInterface::class)->isPlatformSuperAdmin($user)
            || app(TenantGatewayInterface::class)->isMembershipActive((int) $user->getKey(), $payload['tenant_id']);

        if (! $stillEarned) {
            throw AuthException::ssoTicketInvalid();
        }

        // A fixed device name: repeated redeems replace their own prior
        // token (one token per device), so embedding the editor over and
        // over does not accumulate tokens.
        $context = [
            'device_name' => 'baxela-builder-sso',
            'remember' => false,
        ];

        $completion = app(CompleteAuthenticationAction::class);
        $result = $completion->issueToken($user, $context);
        $completion->dispatchEvents($user, $context, (bool) $result['device_is_new']);

        return (object) $result;
    }
}
