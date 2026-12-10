// Sanctum bearer-token principal resolution for the UNIFIED guard
// (auth:sanctum equivalent) and for ResolveTenantGuard's identification-only
// principal read (§3.1). Reuses F's findToken/expiry semantics; the token
// owner must be a user morph and active. Same fail-closed rules as
// ResolvesMachineTenantService, minus the machine tenant binding.
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PersonalAccessToken } from './personal-access-token.entity';
import { USER_MORPH_TYPE } from './user-morph';
import { findToken } from '../tenancy/resolves-machine-tenant.service';

@Injectable()
export class PrincipalResolver {
    constructor(@InjectRepository(PersonalAccessToken) private readonly tokens: Repository<PersonalAccessToken>) {}

    /** The raw PAT row for a bearer value (findToken semantics), or null. */
    async findTokenRow(bearer: string | undefined): Promise<PersonalAccessToken | null> {
        if (!bearer || bearer === '') return null;
        const token = await findToken(this.tokens, bearer);
        if (!token) return null;
        if (token.expiresAt !== null && token.expiresAt.getTime() < Date.now()) return null;
        return token;
    }

    /** Sanctum `tokenCan($ability)`: '*' or the exact ability. */
    can(token: PersonalAccessToken, ability: string): boolean {
        return token.abilities.includes('*') || token.abilities.includes(ability);
    }

    /**
     * The local user id behind a USER bearer token, or null. Mirrors Laravel's
     * `auth:sanctum`: an ordinary (non-machine) token whose tokenable is a
     * User. Machine tokens carry a tenant_id — they are not user sessions.
     */
    async resolveUserId(bearer: string | undefined): Promise<number | null> {
        const token = await this.findTokenRow(bearer);
        if (!token) return null;
        if (token.tokenableType !== USER_MORPH_TYPE) return null;
        return Number(token.tokenableId);
    }
}
