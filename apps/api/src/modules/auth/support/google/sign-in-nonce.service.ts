// Port of Modules\Auth\Support\Google\SignInNonceService (google-sign-in.md
// §4.3): single-use nonces binding a Google ID token to one sign-in attempt.
// Stored HASHED (SHA-256) in Redis with a 5-min TTL; consumption is ATOMIC
// (Lua get-and-delete); every failure FAILS CLOSED with
// auth.google.unavailable (503) — no process-local fallback.
import { Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import Redis from 'ioredis';
import { AUTH_CONFIG } from '../../config';
import { GoogleUnavailableException } from '../../exceptions/auth.exception';

const CONSUME_SCRIPT = `
local value = redis.call('GET', KEYS[1])
if value then
    redis.call('DEL', KEYS[1])
    return 1
end
return 0
`;

@Injectable()
export class SignInNonceService {
    private readonly logger = new Logger(SignInNonceService.name);
    private client: Redis | null = null;

    private redis(): Redis {
        if (this.client === null) {
            this.client = new Redis({
                host: process.env['REDIS_HOST'] ?? '127.0.0.1',
                port: Number(process.env['REDIS_PORT'] ?? 6379),
                maxRetriesPerRequest: 1,
                lazyConnect: true,
            });
            this.client.on('error', () => undefined); // surfaced per-operation below
        }
        return this.client;
    }

    private key(nonce: string): string {
        return `auth:google:nonce:${createHash('sha256').update(nonce).digest('hex')}`;
    }

    /** Mint a fresh nonce and register its hash (TTL from config, 300s). */
    async issue(): Promise<string> {
        const nonce = randomBytes(32).toString('base64url');
        try {
            await this.redis().setex(this.key(nonce), Math.max(1, AUTH_CONFIG.google.nonceTtl), '1');
        } catch (error) {
            throw this.unavailable(error);
        }
        return nonce;
    }

    /** Atomically consume the presented nonce (never restored on failure). */
    async consume(nonce: string): Promise<boolean> {
        try {
            const result = await this.redis().eval(CONSUME_SCRIPT, 1, this.key(nonce));
            return result === 1;
        } catch (error) {
            throw this.unavailable(error);
        }
    }

    private unavailable(error: unknown): GoogleUnavailableException {
        this.logger.error(`google nonce store unavailable: ${error instanceof Error ? error.message : String(error)}`);
        return new GoogleUnavailableException();
    }
}
