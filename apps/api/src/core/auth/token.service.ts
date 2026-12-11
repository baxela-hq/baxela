// Sanctum-parity token service over personal_access_tokens.
// Issue: plaintext returned ONCE as "id|plain"; only sha256 stored.
// Verify: findToken semantics (resolves-machine-tenant.service.ts).
// Revoke: row deletion. Abilities: JSON array; '*' = wildcard (refused
// for machine tokens at both mint and resolve time).
import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type EntityManager } from 'typeorm';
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

    async issue(
        params: {
            tokenableType: string;
            tokenableId: number | string;
            name: string;
            abilities: string[];
            expiresAt: Date | null;
            tenantId?: number | null;
        },
        manager?: object,
    ): Promise<IssuedToken> {
        // When a transaction manager is supplied the row is created inside the
        // caller's transaction (S.1 D6: the token is issued under the user lock).
        const repo = manager ? (manager as EntityManager).getRepository(PersonalAccessToken) : this.tokens;
        const row = repo.create({
            tokenableType: params.tokenableType,
            tokenableId: String(params.tokenableId),
            name: params.name,
            token: 'pending', // unique placeholder until we know the id
            abilitiesRaw: JSON.stringify(params.abilities),
            expiresAt: params.expiresAt,
            tenantId: params.tenantId ?? null,
        });
        const saved = await repo.save(row);

        const plain = randomBytes(20).toString('hex'); // Str::random(40) parity
        saved.token = sha256(plain);
        await repo.update(saved.id, { token: saved.token });

        return { row: saved, plaintext: `${saved.id}|${plain}` };
    }

    async revoke(id: number | string): Promise<void> {
        await this.tokens.delete({ id: String(id) } as never);
    }

    /** One-token-per-device: delete the device's existing token(s) (Tx-aware). */
    async deleteForDevice(tokenableType: string, tokenableId: number | string, name: string, manager?: object): Promise<void> {
        const runner = manager ? (manager as EntityManager).getRepository(PersonalAccessToken) : this.tokens;
        await runner.query(`DELETE FROM personal_access_tokens WHERE tokenable_type = $1 AND tokenable_id = $2 AND name = $3`, [
            tokenableType,
            String(tokenableId),
            name,
        ]);
    }

    /** Sanctum PersonalAccessToken::findOrFail($id) precondition — null when absent. */
    async findById(id: number | string): Promise<PersonalAccessToken | null> {
        return this.tokens.findOne({ where: { id: String(id) } as never });
    }

    /** $user->tokens()->orderByDesc(id) (session lists). */
    async listForUser(tokenableId: number | string): Promise<PersonalAccessToken[]> {
        return this.tokens.find({
            where: { tokenableId: String(tokenableId) } as never,
            order: { id: 'DESC' } as never,
        });
    }

    /** Scoped single-session revoke — false when the token is not the user's. */
    async deleteForUserById(tokenableId: number | string, tokenId: number | string): Promise<boolean> {
        const result = await this.tokens.query(
            `DELETE FROM personal_access_tokens WHERE id = $1 AND tokenable_id = $2`,
            [String(tokenId), String(tokenableId)],
        );
        const affected = Array.isArray(result) ? Number((result[1] as number) ?? 0) : 0;
        return affected > 0;
    }

    /** `$user->tokens()->delete()` — revoke every token of the tokenable (returns the count). */
    async deleteAllForUser(tokenableType: string, tokenableId: number | string, manager?: object): Promise<number> {
        const runner = manager ? (manager as EntityManager).getRepository(PersonalAccessToken) : this.tokens;
        const result = await runner.query(`DELETE FROM personal_access_tokens WHERE tokenable_type = $1 AND tokenable_id = $2`, [
            tokenableType,
            String(tokenableId),
        ]);
        return Array.isArray(result) ? Number((result[1] as number) ?? 0) : 0;
    }

    /**
     * Port of ListMachineTokensController's query (it is deliberately NOT
     * tenant-scoped in Laravel — replicated verbatim). Returns the machine-
     * token metadata rows, newest first.
     */
    async listMachineTokens(): Promise<MachineTokenRow[]> {
        return (await this.tokens.query(
            `SELECT id, name, abilities, created_at, expires_at, last_used_at
             FROM personal_access_tokens
             WHERE abilities IN ('["orders.read"]', '["products.read"]')
                OR abilities::jsonb @> '"orders.read"'::jsonb
                OR abilities::jsonb @> '"products.read"'::jsonb
             ORDER BY created_at DESC`,
        )) as MachineTokenRow[];
    }

    can(token: PersonalAccessToken, ability: string): boolean {
        return token.abilities.includes('*') || token.abilities.includes(ability);
    }
}

export interface MachineTokenRow {
    id: string;
    name: string;
    abilities: string;
    created_at: Date | null;
    expires_at: Date | null;
    last_used_at: Date | null;
}
