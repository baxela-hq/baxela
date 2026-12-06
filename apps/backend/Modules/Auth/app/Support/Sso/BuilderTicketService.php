<?php

namespace Modules\Auth\Support\Sso;

use Illuminate\Contracts\Redis\Factory as RedisFactory;
use Illuminate\Redis\Connections\Connection;
use Modules\Auth\Exceptions\AuthException;
use Modules\Auth\Models\User;
use Random\RandomException;

/**
 * Single-use tickets for the admin → builder SSO handoff (E2).
 *
 * The admin panel (already authenticated, 2FA satisfied) mints a ticket
 * for its user + active store and passes it to the builder app; the
 * builder redeems it at the public endpoint and receives the same
 * SignInResource a password sign-in produces. Storage contract, verbatim
 * from SignInNonceService — the two differ only in what the value binds:
 *
 * - Values are stored HASHED (SHA-256) — the cache never holds a usable
 *   ticket; the payload (user id + tenant id) rides the value in clear:
 *   both ids are non-secret, and the hash of the ticket is what gates
 *   access to them.
 * - The shared Redis store backs multi-instance deployments; a
 *   process-local fallback would silently break single-use and is refused.
 * - Consumption is ATOMIC (Lua get-and-delete): two concurrent redeems of
 *   the same ticket yield exactly one winner.
 * - Consumed tickets are never restored, whatever happens later — a
 *   failed redeem still burns the ticket, forcing a fresh mint.
 * - Every failure FAILS CLOSED: Redis unavailability rejects the attempt
 *   rather than degrading to a weaker store.
 */
class BuilderTicketService
{
    /** Atomic get-and-delete: the single winner consumes, everyone else loses. */
    private const string CONSUME_SCRIPT = <<<'LUA'
        local value = redis.call('GET', KEYS[1])
        if value then
            redis.call('DEL', KEYS[1])
            return value
        end
        return false
    LUA;

    public function __construct(
        protected RedisFactory $redis,
    ) {}

    /**
     * Mint a fresh ticket binding the admin's user to the store the
     * panel is scoped to.
     *
     * @return array{ticket: string, expires_in: int}
     *
     * @throws AuthException AUTH_SSO_UNAVAILABLE when Redis is down
     */
    public function issue(User $user, int $tenantId): array
    {
        try {
            $ticket = bin2hex(random_bytes(32));
        } catch (RandomException $e) {
            throw $this->unavailable($e);
        }

        $ttl = $this->ttl();

        try {
            $this->connection()->setex($this->key($ticket), $ttl, json_encode([
                'user_id' => (int) $user->getKey(),
                'tenant_id' => $tenantId,
            ], JSON_THROW_ON_ERROR));
        } catch (\Throwable $e) {
            throw $this->unavailable($e);
        }

        return ['ticket' => $ticket, 'expires_in' => $ttl];
    }

    /**
     * Atomically consume the presented ticket. Null when it was never
     * issued, already consumed, or expired — the caller treats all three
     * as `sso.ticket_invalid`. Consumed tickets are never restored.
     *
     * @return array{user_id: int, tenant_id: int}|null
     *
     * @throws AuthException AUTH_SSO_UNAVAILABLE when Redis is down
     */
    public function consume(string $ticket): ?array
    {
        try {
            $value = $this->connection()->command('eval', [self::CONSUME_SCRIPT, [$this->key($ticket)], 1]);
        } catch (\Throwable $e) {
            throw $this->unavailable($e);
        }

        if ($value === false || ! is_string($value)) {
            return null;
        }

        $decoded = json_decode($value, true);
        if (! is_array($decoded) || ! isset($decoded['user_id'], $decoded['tenant_id'])) {
            return null;
        }

        return [
            'user_id' => (int) $decoded['user_id'],
            'tenant_id' => (int) $decoded['tenant_id'],
        ];
    }

    private function connection(): Connection
    {
        return $this->redis->connection();
    }

    private function key(string $ticket): string
    {
        return 'auth:sso:builder:'.hash('sha256', $ticket);
    }

    private function ttl(): int
    {
        return max(1, (int) config('auth.sso.ticket_ttl', 120));
    }

    private function unavailable(\Throwable $e): AuthException
    {
        report($e);

        return AuthException::ssoUnavailable();
    }
}
