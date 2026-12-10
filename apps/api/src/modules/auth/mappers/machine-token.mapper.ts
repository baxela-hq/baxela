// Machine-token response shapes (the controllers' inline json, ported here).
import type { IssuedToken, MachineTokenRow } from '../../../core/auth/token.service';

function iso(value: Date | null | undefined): string | null {
    return value === null || value === undefined ? null : new Date(value).toISOString();
}

export function toCreatedMachineToken(issued: IssuedToken): Record<string, unknown> {
    const row = issued.row;
    return {
        data: {
            id: Number(row.id),
            name: row.name,
            abilities: row.abilities,
            tenant_id: row.tenantId === null ? null : Number(row.tenantId),
            expires_at: iso(row.expiresAt),
            token: issued.plaintext,
        },
    };
}

export function toMachineTokenList(rows: MachineTokenRow[]): Record<string, unknown> {
    return {
        data: rows.map((row) => {
            let abilities: unknown = row.abilities;
            try {
                abilities = JSON.parse(row.abilities) as unknown;
            } catch {
                abilities = row.abilities;
            }
            return {
                id: Number(row.id),
                name: row.name,
                abilities,
                created_at: iso(row.created_at),
                expires_at: iso(row.expires_at),
                last_used_at: iso(row.last_used_at),
            };
        }),
    };
}
