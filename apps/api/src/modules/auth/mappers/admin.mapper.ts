// Ports of the Admin\* transformers (User/Role/Permission/Account/Stats) +
// the shared SessionResource.
import type { PersonalAccessToken } from '../../../core/auth/personal-access-token.entity';
import type { AdminUserRow } from '../repositories/user.repository';

export interface PermissionPair {
    id: number;
    name: string;
}

export interface RolePair {
    id: number;
    name: string;
    permissions: PermissionPair[];
}

function iso(value: Date | null | undefined): string | null {
    return value === null || value === undefined ? null : new Date(value).toISOString();
}

export function toPermission(p: PermissionPair): Record<string, unknown> {
    return { id: p.id, name: p.name };
}

export function toRole(r: RolePair): Record<string, unknown> {
    return { id: r.id, name: r.name, permissions: r.permissions.map(toPermission) };
}

export function toAdminUser(user: AdminUserRow, roles: RolePair[]): Record<string, unknown> {
    return {
        id: Number(user.id),
        email: user.email,
        email_verified_at: iso(user.email_verified_at),
        is_active: user.is_active,
        comment: user.comment ?? null,
        created_at: iso(user.created_at),
        updated_at: iso(user.updated_at),
        roles: roles.map(toRole),
    };
}

export function toAccount(
    user: { id: string | number; email: string },
    roles: RolePair[],
    permissions: string[],
    tenantId: number | null,
): Record<string, unknown> {
    return {
        id: Number(user.id),
        email: user.email,
        roles: roles.map(toRole),
        permissions,
        tenant_id: tenantId,
    };
}

export function toSession(token: PersonalAccessToken, currentTokenId: string | null): Record<string, unknown> {
    return {
        id: Number(token.id),
        name: token.name,
        abilities: token.abilities,
        created_at: iso(token.createdAt),
        last_used_at: iso(token.lastUsedAt),
        expires_at: iso(token.expiresAt),
        is_current: currentTokenId !== null && String(token.id) === currentTokenId,
    };
}
