// Port of Modules\Auth\Support\Sso\BuilderTicketService (E2): single-use
// admin → builder tickets. Ticket = 64 hex chars; key `auth:sso:builder:<sha256>`;
// the VALUE binds {user_id, tenant_id} in clear (non-secret ids — the hash is
// the gate). Atomic Lua get-and-delete; consumed tickets are never restored;
// Redis failure FAILS CLOSED (503).
import { Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import Redis from 'ioredis';
import { AUTH_CONFIG } from '../../config';
import { SsoUnavailableException } from '../../exceptions/auth.exception';

const CONSUME_SCRIPT = `
local value = redis.call('GET', KEYS[1])
if value then
    redis.call('DEL', KEYS[1])
    return value
end
return false
`;

export interface BuilderTicketPayload {
    user_id: number;
    tenant_id: number;
}

@Injectable()
export class BuilderTicketService {
    private readonly logger = new Logger(BuilderTicketService.name);
    private client: Redis | null = null;

    private redis(): Redis {
        if (this.client === null) {
            this.client = new Redis({
                host: process.env['REDIS_HOST'] ?? '127.0.0.1',
                port: Number(process.env['REDIS_PORT'] ?? 6379),
                maxRetriesPerRequest: 1,
                lazyConnect: true,
            });
            this.client.on('error', () => undefined);
        }
        return this.client;
    }

    private key(ticket: string): string {
        return `auth:sso:builder:${createHash('sha256').update(ticket).digest('hex')}`;
    }

    private ttl(): number {
        return Math.max(1, AUTH_CONFIG.sso.ticketTtl);
    }

    async issue(userId: number, tenantId: number): Promise<{ ticket: string; expires_in: number }> {
        const ticket = randomBytes(32).toString('hex');
        const ttl = this.ttl();
        try {
            await this.redis().setex(this.key(ticket), ttl, JSON.stringify({ user_id: userId, tenant_id: tenantId }));
        } catch (error) {
            throw this.unavailable(error);
        }
        return { ticket, expires_in: ttl };
    }

    async consume(ticket: string): Promise<BuilderTicketPayload | null> {
        let value: unknown;
        try {
            value = await this.redis().eval(CONSUME_SCRIPT, 1, this.key(ticket));
        } catch (error) {
            throw this.unavailable(error);
        }
        if (value === false || typeof value !== 'string') return null;
        try {
            const decoded = JSON.parse(value) as Partial<BuilderTicketPayload>;
            if (typeof decoded.user_id !== 'number' || typeof decoded.tenant_id !== 'number') return null;
            return { user_id: decoded.user_id, tenant_id: decoded.tenant_id };
        } catch {
            return null;
        }
    }

    private unavailable(error: unknown): SsoUnavailableException {
        this.logger.error(`builder ticket store unavailable: ${error instanceof Error ? error.message : String(error)}`);
        return new SsoUnavailableException();
    }
}
