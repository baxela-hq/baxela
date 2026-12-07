import {
    Injectable,
    Logger,
    type OnApplicationBootstrap,
} from '@nestjs/common';
import { BaseException } from '../errors/base.exception';
import type { GatewayToken } from './tokens';

// The single provider-resolution mechanism (R3-02 / E step 6):
//   a. this registry owns canonical tokens + fail-closed defaults
//   b. owning modules register real implementations from their own module
//      initializers — no cross-module imports, no cycles
//   c. the composition root imports all feature modules; resolution happens
//      per resolve() call
//   d. startup validation: more than one real registration per token fails
//      the boot; the resolved map (real vs fail-closed) is logged once
//   e. consumers inject THIS service — never a provider under the symbol
@Injectable()
export class GatewayRegistry implements OnApplicationBootstrap {
    private readonly logger = new Logger(GatewayRegistry.name);
    private readonly implementations = new Map<symbol, object>();
    private readonly tokenNames = new Map<symbol, string>();

    register(token: GatewayToken, tokenName: string, implementation: object): void {
        if (this.implementations.has(token)) {
            // R3-02(d): exactly one real implementation per token.
            throw new Error(
                `GatewayRegistry: duplicate registration for ${tokenName} (already registered by ${
                    this.tokenNames.get(token) ?? '?'
                })`,
            );
        }
        this.implementations.set(token, implementation);
        this.tokenNames.set(token, tokenName);
    }

    /** Real implementation, or the fail-closed default that throws on call. */
    resolve<T extends object>(token: GatewayToken, tokenName: string): T {
        const impl = this.implementations.get(token);
        if (impl) return impl as T;
        return this.failClosed<T>(tokenName);
    }

    /** True when a real implementation is registered (used by startup log + tests). */
    has(token: GatewayToken): boolean {
        return this.implementations.has(token);
    }

    onApplicationBootstrap(): void {
        const lines = [...this.tokenNames.entries()].map(
            ([symbol, name]) => `${name}: ${this.implementations.has(symbol) ? 'real' : 'fail-closed'}`,
        );
        this.logger.log(`gateway resolution map (${lines.length} registered): ${lines.join(', ')}`);
    }

    private failClosed<T extends object>(tokenName: string): T {
        const handler: Record<string, unknown> = new Proxy(
            {},
            {
                get: (_t, prop) => {
                    if (prop === 'then') return undefined; // not a thenable
                    throw new BaseException('core.gateway.unimplemented', 503, { gateway: tokenName }, true);
                },
            },
        );
        return handler as T;
    }
}
