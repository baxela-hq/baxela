// Port of ResolvesMachineTenant (multi-tenancy §3.1/§9.7): the tenant
// comes from the bearer token's stored tenant_id — never from a header.
// A machine token is issued for exactly one store; its tenant_id is
// immutable after issuance; ordinary user tokens carry none.
// Fail closed on every token problem: missing, unknown, expired, revoked
// (row deleted), wildcard-ability, or no tenant bound.
import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PersonalAccessToken } from '../auth/personal-access-token.entity';
import type { TenantSnapshotDto } from '../gateways/interfaces/tenant.gateway';
import { GATEWAY_TOKENS } from '../gateways/tokens';
import { GatewayRegistry } from '../gateways/gateway-registry';

@Injectable()
export class ResolvesMachineTenantService {
    constructor(
        @InjectRepository(PersonalAccessToken) private readonly tokens: Repository<PersonalAccessToken>,
        private readonly gateways: GatewayRegistry,
    ) {}

    async resolve(bearer: string | undefined): Promise<TenantSnapshotDto | null> {
        if (!bearer || bearer === '') return null;

        const token = await findToken(this.tokens, bearer);
        if (!token) return null; // unknown or revoked (revocation is row deletion)

        if (token.expiresAt !== null && token.expiresAt.getTime() < Date.now()) return null;

        // Wildcard tokens are refused at mint time; refuse here too
        // (defense in depth — gap-C2 D14).
        if (token.abilities.includes('*')) return null;

        // An ordinary user token is not a machine token: it has no store.
        if (token.tenantId === null) return null;

        const tenants = this.gateways.resolve<import('../gateways/interfaces/tenant.gateway').TenantGateway>(
            GATEWAY_TOKENS.TENANT,
            'TenantGateway',
        );
        return tenants.find(token.tenantId);
    }
}

/** Sanctum PersonalAccessToken::findToken parity. */
export async function findToken(
    repo: Repository<PersonalAccessToken>,
    plaintext: string,
): Promise<PersonalAccessToken | null> {
    if (plaintext.includes('|')) {
        const [id, plain] = plaintext.split('|', 2);
        const row = await repo.findOne({ where: { id: String(id) } as never });
        if (!row) return null;
        return hashEquals(row.token, sha256(plain!)) ? row : null;
    }
    return repo.findOne({ where: { token: sha256(plaintext) } });
}

export function sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
}

function hashEquals(stored: string, candidate: string): boolean {
    if (stored.length !== candidate.length) return false;
    let diff = 0;
    for (let i = 0; i < stored.length; i++) diff |= stored.charCodeAt(i) ^ candidate.charCodeAt(i);
    return diff === 0;
}
