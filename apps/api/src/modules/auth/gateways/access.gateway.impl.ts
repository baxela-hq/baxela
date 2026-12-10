// Port of Modules\Auth\Gateways\AccessGateway (AccessGateway.php:20-232) — the
// real Core ⇄ Auth boundary that replaces the dev stand-in. Identity + RBAC
// only: no invented crypto (token hashing/comparison lives in F's TokenService;
// the inert-account password is Laravel's bcrypt `hashed` cast). Every method
// mirrors its Laravel counterpart; the file:line citations are in the
// completion note for the owner's line review.
import { Injectable, NotFoundException } from '@nestjs/common';
import { TenantContextService } from '../../../core/tenancy/tenant-context.service';
import type { AccessGateway } from '../../../core/gateways/interfaces/access.gateway';
import { GUARDS } from '../module';
import { AuthUserRepository } from '../repositories/user.repository';
import { AuthRoleRepository } from '../repositories/role.repository';
import { AuthPermissionRepository } from '../repositories/permission.repository';
import { ModelHasRoleRepository } from '../repositories/model-has-role.repository';
import { ModelHasPermissionRepository } from '../repositories/model-has-permission.repository';
import { RoleHasPermissionRepository } from '../repositories/role-has-permission.repository';
import { buildWildcardIndex, impliesWildcard } from '../support/wildcard';
import { USER_MORPH_TYPE } from '../support/platform-role-assignment';
import { hashPassword, randomPassword } from '../support/passwords';

/**
 * The per-module admin wildcards a store owner needs (AccessGateway.php:148-171).
 * One wildcard per module, NEVER a global '*': platform routes carry no
 * permission row (§4.1), but a wildcard MATCHES the checked name — a global
 * wildcard would silently unlock the platform. The membership wildcard is
 * Category 2; the Tenant module's platform CRUD (tenants.*) is absent.
 */
export const TENANT_OWNER_WILDCARDS = [
    'audit.admin.*',
    'builder.admin.*',
    'auth.admin.*',
    'carousel.admin.*',
    'cart.admin.*',
    'catalog.admin.*',
    'contact.admin.*',
    'content.admin.*',
    'discount.admin.*',
    'inventory.admin.*',
    'media.admin.*',
    'menu.admin.*',
    'notification.admin.*',
    'order.admin.*',
    'payment.admin.*',
    'setting.admin.*',
    'shipping.admin.*',
    'support.admin.*',
    'tax.admin.*',
    'tenant.admin.memberships.*',
    'user.admin.*',
    'webhook.admin.*',
] as const;

@Injectable()
export class AccessGatewayImpl implements AccessGateway {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly roles: AuthRoleRepository,
        private readonly permissions: AuthPermissionRepository,
        private readonly modelHasRoles: ModelHasRoleRepository,
        private readonly modelHasPermissions: ModelHasPermissionRepository,
        private readonly roleHasPermissions: RoleHasPermissionRepository,
        private readonly context: TenantContextService,
    ) {}

    /** AccessGateway.php:22-30 — wraps spatie `can()`; fail-closed on unsynced permissions. */
    async userCan(userId: number, permission: string): Promise<boolean> {
        // Gate::before (AuthServiceProvider.php:46-52) — the team-immune
        // super-admin bypass short-circuits every ability check.
        if (await this.isPlatformSuperAdmin(userId)) return true;
        const names = await this.modelHasPermissions.permissionNamesForUser(
            userId,
            USER_MORPH_TYPE,
            this.context.tenantId(),
            GUARDS.WEB,
        );
        const index = buildWildcardIndex(names, GUARDS.WEB);
        // Laravel catches ONLY PermissionDoesNotExist here; on the wildcard
        // path an absent checked name simply misses the index (false), while
        // unexpected errors must bubble to the 500 envelope as in Laravel —
        // so there is deliberately no catch.
        return impliesWildcard(permission, GUARDS.WEB, index);
    }

    /** AccessGateway.php:32-39 — PlatformRoleAssignment::holdsSuperAdmin (NULL-team). */
    async isPlatformSuperAdmin(userId: number): Promise<boolean> {
        return this.modelHasRoles.holdsSuperAdmin(userId, USER_MORPH_TYPE, GUARDS.WEB);
    }

    /** AccessGateway.php:41-53 — active users holding any role (team-agnostic pivot). */
    async adminUserIds(): Promise<number[]> {
        return this.modelHasRoles.activeAdminUserIds(USER_MORPH_TYPE);
    }

    /** AccessGateway.php:55-72 — active staff of one store (team-scoped pivot + guard). */
    async tenantAdminUserIds(tenantId: number): Promise<number[]> {
        return this.modelHasRoles.activeTenantRoleUserIds(tenantId, USER_MORPH_TYPE, GUARDS.WEB);
    }

    /** AccessGateway.php:74-80. */
    async getUserEmailsByIds(ids: Array<number | string>): Promise<Record<string, string>> {
        return this.users.emailsByIds(ids);
    }

    /** AccessGateway.php:82-88. */
    async getUserIdsByEmails(emails: string[]): Promise<Record<string, number>> {
        return this.users.idsByEmails(emails);
    }

    /** AccessGateway.php:90-96. */
    async listUserIds(): Promise<number[]> {
        return this.users.allIds();
    }

    /** AccessGateway.php:98-130 — case-insensitive lookup, inert account if absent. */
    async ensureUserByEmail(email: string): Promise<number> {
        const canonical = email.trim().toLowerCase();
        const existing = await this.users.idByLowerEmail(canonical);
        if (existing !== null) return existing;

        try {
            return await this.users.insertInert(canonical, hashPassword(randomPassword(32)));
        } catch (error) {
            // UniqueConstraintViolationException parity — a concurrent import won.
            const adopted = await this.users.idByLowerEmail(canonical);
            if (adopted === null) throw error;
            return adopted;
        }
    }

    /** AccessGateway.php:132-138 — SELECT … FOR UPDATE (caller supplies the transaction). */
    async lockUser(userId: number): Promise<boolean> {
        return this.users.lockForUpdate(userId);
    }

    /** AccessGateway.php:173-194 — idempotent seed of the 22 wildcards + owner role. */
    async seedTenantRoles(tenantId: number): Promise<number> {
        const permissionIds: number[] = [];
        for (const name of TENANT_OWNER_WILDCARDS) {
            permissionIds.push(await this.permissions.firstOrCreateId(name, GUARDS.WEB));
        }
        const roleId = await this.roles.firstOrCreateOwner(tenantId);
        await this.roleHasPermissions.sync(roleId, permissionIds);
        return roleId;
    }

    /** AccessGateway.php:196-212 — reject platform/foreign roles, then attach. */
    async assignTenantRole(userId: number, tenantId: number, roleId: number): Promise<void> {
        const roleTenant = await this.roles.tenantIdOf(roleId);
        // Role::findOrFail / User::findOrFail render the generic http.404
        // envelope in Laravel — generic Errors would 500.
        if (roleTenant === undefined) throw new NotFoundException();
        if ((roleTenant ?? 0) !== tenantId) throw new Error('The role does not belong to the tenant.');
        if (!(await this.users.existsById(userId))) throw new NotFoundException();
        await this.modelHasRoles.assign(userId, tenantId, roleId, USER_MORPH_TYPE);
    }

    /** AccessGateway.php:214-231 — team-scoped replace of the member's role set. */
    async syncTenantMemberRoles(userId: number, tenantId: number, roleIds: number[]): Promise<void> {
        const unique = [...new Set(roleIds.map(Number))];
        const found = await this.roles.tenantsByIds(unique);
        if (found.length !== unique.length) throw new NotFoundException();
        for (const role of found) {
            if ((role.tenantId ?? 0) !== tenantId) throw new Error('The role does not belong to the tenant.');
        }
        if (!(await this.users.existsById(userId))) throw new NotFoundException();
        await this.modelHasRoles.syncRoles(userId, tenantId, unique, USER_MORPH_TYPE);
    }
}
