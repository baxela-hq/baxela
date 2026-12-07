// Sanctum-parity token service over personal_access_tokens.
// Issue: plaintext returned ONCE as "id|plain"; only sha256 stored.
// Verify: findToken semantics (resolves-machine-tenant.service.ts).
// Revoke: row deletion. Abilities: JSON array; '*' = wildcard (refused
// for machine tokens at both mint and resolve time).
import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PersonalAccessToken } from './personal-access-token.entity';
import { sha256 } from '../tenancy/resolves-machine-tenant.service';

export interface IssuedToken {
    row: PersonalAccessToken;
    /** Plaintext, shown once — "id|plain". */
    plaintext: string;
}

@Injectable()
export class TokenService {
    constructor(@InjectRepository(PersonalAccessToken) private readonly tokens: Repository<PersonalAccessToken>) {}

    async issue(params: {
        tokenableType: string;
        tokenableId: number | string;
        name: string;
        abilities: string[];
        expiresAt: Date | null;
        tenantId?: number | null;
    }): Promise<IssuedToken> {
        const row = this.tokens.create({
            tokenableType: params.tokenableType,
            tokenableId: String(params.tokenableId),
            name: params.name,
            token: 'pending', // unique placeholder until we know the id
            abilitiesRaw: JSON.stringify(params.abilities),
            expiresAt: params.expiresAt,
            tenantId: params.tenantId ?? null,
        });
        const saved = await this.tokens.save(row);

        const plain = randomBytes(20).toString('hex'); // Str::random(40) parity
        saved.token = sha256(plain);
        await this.tokens.update(saved.id, { token: saved.token });

        return { row: saved, plaintext: `${saved.id}|${plain}` };
    }

    async revoke(id: number | string): Promise<void> {
        await this.tokens.delete({ id: String(id) } as never);
    }

    can(token: PersonalAccessToken, ability: string): boolean {
        return token.abilities.includes('*') || token.abilities.includes(ability);
    }
}
