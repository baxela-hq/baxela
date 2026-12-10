// DEV-ONLY AccessGateway stand-in (NODE_ENV !== production). It satisfies the
// contract so Tenant's 5 AccessGateway-calling actions (4 membership +
// provisioning) resolve, but it performs NO authentication and holds NO
// users — K replaces it with the real Sanctum/RBAC implementation and its
// AuthorizeTenantAccess (§3.2). Mutating identity calls fail closed with a
// loud, greppable error so nothing accidentally relies on the stand-in.
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { GatewayRegistry } from './gateway-registry';
import { GATEWAY_TOKENS } from './tokens';
import type { AccessGateway } from './interfaces/access.gateway';

const UNIMPLEMENTED = 'core.gateway.unimplemented';

@Injectable()
export class DevDefaultAccessGateway implements AccessGateway, OnModuleInit {
    private readonly logger = new Logger(DevDefaultAccessGateway.name);

    constructor(private readonly registry: GatewayRegistry) {}

    onModuleInit(): void {
        if (process.env['NODE_ENV'] === 'production') return;
        this.registry.register(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway', this);
        this.logger.warn('AccessGateway: DEV STAND-IN registered (no auth/RBAC) — K replaces it.');
    }

    async userCan(): Promise<boolean> {
        return false;
    }
    async isPlatformSuperAdmin(): Promise<boolean> {
        return false;
    }
    async adminUserIds(): Promise<number[]> {
        return [];
    }
    async tenantAdminUserIds(): Promise<number[]> {
        return [];
    }
    async getUserEmailsByIds(ids: Array<number | string>): Promise<Record<string, string>> {
        void ids;
        return {};
    }
    async getUserIdsByEmails(emails: string[]): Promise<Record<string, number>> {
        void emails;
        return {};
    }
    async listUserIds(): Promise<number[]> {
        return [];
    }
    async ensureUserByEmail(email: string): Promise<number> {
        throw new Error(`${UNIMPLEMENTED}: ensureUserByEmail (${email}) — Phase K`);
    }
    async lockUser(userId: number): Promise<boolean> {
        void userId;
        return true; // SQLite parity: no row lock; transaction serialization still applies.
    }
    async seedTenantRoles(tenantId: number): Promise<number> {
        throw new Error(`${UNIMPLEMENTED}: seedTenantRoles (${tenantId}) — Phase K`);
    }
    async assignTenantRole(userId: number, tenantId: number, roleId: number): Promise<void> {
        throw new Error(`${UNIMPLEMENTED}: assignTenantRole (${userId}, ${tenantId}, ${roleId}) — Phase K`);
    }
    async syncTenantMemberRoles(userId: number, tenantId: number, _roleIds: number[]): Promise<void> {
        throw new Error(`${UNIMPLEMENTED}: syncTenantMemberRoles (${userId}, ${tenantId}) — Phase K`);
    }
}