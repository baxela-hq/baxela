// Ports of Admin\Account\ShowAccountAction + Admin\Stats\ShowStatsAction +
// Admin\Permission\ListPermissionsAction.
import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { GUARDS, ROLES } from '../../module';
import { AuthUserRepository } from '../../repositories/user.repository';
import { AuthPermissionRepository } from '../../repositories/permission.repository';
import { ModelHasRoleRepository } from '../../repositories/model-has-role.repository';
import { ModelHasPermissionRepository } from '../../repositories/model-has-permission.repository';
import { RoleHasPermissionRepository } from '../../repositories/role-has-permission.repository';
import { USER_MORPH_TYPE } from '../../support/platform-role-assignment';
import type { PermissionPair, RolePair } from '../../mappers/admin.mapper';

@Injectable()
export class AdminAccountActions {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly modelHasRoles: ModelHasRoleRepository,
        private readonly modelHasPermissions: ModelHasPermissionRepository,
        private readonly rolePermissions: RoleHasPermissionRepository,
        private readonly context: TenantContextService,
    ) {}

    async rolesWithPermissions(userId: number, tenantId: number): Promise<RolePair[]> {
        const roles = await this.modelHasRoles.rolesForUser(userId, tenantId, USER_MORPH_TYPE);
        const out: RolePair[] = [];
        for (const role of roles) {
            out.push({ id: role.id, name: role.name, permissions: await this.rolePermissions.permissionsOfRole(role.id) });
        }
        return out;
    }

    /** ShowAccountAction + AccountResource (super-admin → ['*']). */
    async show(userId: number): Promise<{ user: { id: number; email: string }; roles: RolePair[]; permissions: string[]; tenantId: number | null }> {
        const user = await this.users.findFullById(userId);
        const tenantId = this.context.tenantId();
        const roles = tenantId === null ? [] : await this.rolesWithPermissions(userId, tenantId);

        let permissions: string[];
        if (tenantId !== null && (await this.modelHasRoles.hasRoleInTeam(userId, tenantId, USER_MORPH_TYPE, ROLES.SUPER_ADMIN))) {
            permissions = ['*'];
        } else {
            permissions = await this.modelHasPermissions.permissionNamesForUser(userId, USER_MORPH_TYPE, tenantId, GUARDS.WEB);
        }
        return { user: { id: Number(user!.id), email: user!.email }, roles, permissions, tenantId };
    }

    /** ShowStatsAction: role-less customers + month windows + change %. */
    async stats(): Promise<{ customers_count: number; new_customers_this_month: number; customers_change_percent: number | null }> {
        const tenantId = this.context.tenantId();
        const counts = await this.users.customerCounts(tenantId ?? 0);
        return {
            customers_count: counts.total,
            new_customers_this_month: counts.thisMonth,
            customers_change_percent: counts.lastMonth === 0 ? null : Math.round(((counts.thisMonth - counts.lastMonth) / counts.lastMonth) * 1000) / 10,
        };
    }
}

@Injectable()
export class ListPermissionsAction {
    constructor(private readonly permissions: AuthPermissionRepository) {}
    async handle(): Promise<PermissionPair[]> {
        return this.permissions.listOrdered();
    }
}
