<?php

namespace Modules\Builder\Support\EditMode;

use Illuminate\Contracts\Redis\Factory as RedisFactory;
use Illuminate\Redis\Connections\Connection;
use Modules\Builder\Exceptions\EditModeException;
use Random\RandomException;

/**
 * Single-use tickets + short-lived sessions for storefront live
 * editing (Phase 3A). The storage contract mirrors the builder SSO
 * ticket (Modules\Auth\Support\Sso\BuilderTicketService):
 *
 * - Values are stored HASHED (SHA-256 keys) — the store never holds a
 *   usable ticket/token; the payload (user id + tenant id) rides the
 *   value in clear (both ids are non-secret).
 * - The shared Redis store backs multi-instance deployments; a
 *   process-local fallback would silently break single-use and is
 *   refused.
 * - Ticket consumption is ATOMIC (Lua get-and-delete): two concurrent
 *   redeems of the same ticket yield exactly one winner. Consumed
 *   tickets are never restored — a failed redeem still burns it.
 * - Sessions are the redeem product: opaque tokens verified by the
 *   storefront per request (see VerifyEditSessionAction). Verification
 *   is read-only and tenant-bound at the action layer.
 * - Every failure FAILS CLOSED: Redis unavailability rejects rather
 *   than degrading to a weaker store.
 */
class EditTicketService
{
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
     * Mint a fresh single-use ticket binding the builder user to the
     * store their builder session is scoped to.
     *
     * @return array{ticket: string, expires_in: int}
     */
    public function issue(int $userId, int $tenantId): array
    {
        $ticket = $this->randomToken();
        $ttl = $this->ticketTtl();

        try {
            $this->connection()->setex($this->ticketKey($ticket), $ttl, json_encode([
                'user_id' => $userId,
                'tenant_id' => $tenantId,
            ], JSON_THROW_ON_ERROR));
        } catch (\Throwable $e) {
            throw $this->unavailable($e);
        }

        return ['ticket' => $ticket, 'expires_in' => $ttl];
    }

    /**
     * Atomically consume a ticket. Null when never issued, already
     * consumed, or expired — the caller treats all three alike.
     *
     * @return array{user_id: int, tenant_id: int}|null
     */
    public function consume(string $ticket): ?array
    {
        try {
            $value = $this->connection()->command('eval', [self::CONSUME_SCRIPT, [$this->ticketKey($ticket)], 1]);
        } catch (\Throwable $e) {
            throw $this->unavailable($e);
        }

        return $this->decode($value);
    }

    /**
     * Create an edit session for a redeemed ticket: the opaque token
     * the storefront carries in its (httpOnly) edit cookie.
     *
     * @return array{token: string, max_age: int}
     */
    public function createSession(int $userId, int $tenantId): array
    {
        $token = $this->randomToken();
        $ttl = $this->sessionTtl();

        try {
            $this->connection()->setex($this->sessionKey($token), $ttl, json_encode([
                'user_id' => $userId,
                'tenant_id' => $tenantId,
            ], JSON_THROW_ON_ERROR));
        } catch (\Throwable $e) {
            throw $this->unavailable($e);
        }

        return ['token' => $token, 'max_age' => $ttl];
    }

    /**
     * Read an edit session without consuming it (per-request verify).
     *
     * @return array{user_id: int, tenant_id: int}|null
     */
    public function verify(string $token): ?array
    {
        try {
            $value = $this->connection()->get($this->sessionKey($token));
        } catch (\Throwable $e) {
            throw $this->unavailable($e);
        }

        return $this->decode($value);
    }

    private function randomToken(): string
    {
        try {
            return bin2hex(random_bytes(32));
        } catch (RandomException $e) {
            throw $this->unavailable($e);
        }
    }

    /**
     * @return array{user_id: int, tenant_id: int}|null
     */
    private function decode(mixed $value): ?array
    {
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

    private function ticketKey(string $ticket): string
    {
        return 'builder:edit:ticket:'.hash('sha256', $ticket);
    }

    private function sessionKey(string $token): string
    {
        return 'builder:edit:session:'.hash('sha256', $token);
    }

    private function ticketTtl(): int
    {
        return max(1, (int) config('builder.edit_mode.ticket_ttl', 120));
    }

    private function sessionTtl(): int
    {
        return max(1, (int) config('builder.edit_mode.session_ttl', 1800));
    }

    private function unavailable(\Throwable $e): EditModeException
    {
        report($e);

        return EditModeException::unavailable();
    }
}
