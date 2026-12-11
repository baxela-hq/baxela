// Ports of Admin\Role\* (AbstractRoleAction guards + the four actions).
// Super-admin-name and cross-tenant writes → 403 (AuthorizationException);
// in-use delete → 422; failures inside the write tx → typed 400s.
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { BaseException } from '../../../../core/errors/base.exception';
import { TenantContextService, TENANT_MODE } from '../../../../core/tenancy/tenant-context.service';
import { AUTH_CODES } from '../../exceptions/auth.exception';
import { ROLES } from '../../module';
import type { RoleDto } from '../../dto/admin.dto';
import { AuthRoleRepository } from '../../repositories/role.repository';
import { AuthPermissionRepository } from '../../repositories/permission.repository';
import { RoleHasPermissionRepository } from '../../repositories/role-has-permission.repository';
import { USER_MORPH_TYPE } from '../../support/platform-role-assignment';
import type { RolePair } from '../../mappers/admin.mapper';

function validation422(fieldErrors: Record<string, string[]>): BaseException {
    return new BaseException('http.422', 422, { errors: fieldErrors });
}

@Injectable()
export class AdminRoleActions {
    constructor(
        private readonly roles: AuthRoleRepository,
        private readonly permissions: AuthPermissionRepository,
        private readonly rolePermissions: RoleHasPermissionRepository,
        private readonly context: TenantContextService,
    ) {}

    private requireContextTenantId(): number {
        if (this.context.mode() !== TENANT_MODE.TENANT || this.context.tenantId() === null) {
            throw new ForbiddenException();
        }
        return this.context.tenantId() as number;
    }

    private assertNotSuperAdmin(role: { name: string }): void {
        if (role.name === ROLES.SUPER_ADMIN) throw new ForbiddenException();
    }

    private assertWithinContextTenant(role: { tenantId: number | null }): void {
        if ((role.tenantId ?? 0) !== this.requireContextTenantId()) throw new ForbiddenException();
    }

    private async assertPermissionsExist(permissionIds: number[] | null | undefined): Promise<void> {
        if (!permissionIds) return;
        for (let i = 0; i < permissionIds.length; i++) {
            if (!(await this.permissions.existsById(permissionIds[i]!))) {
                throw validation422({ [`permission_ids.${i}`]: ['The selected permission ids is invalid.'] });
            }
        }
    }

    private async withPermissions(role: { id: number; name: string }): Promise<RolePair> {
        return { id: role.id, name: role.name, permissions: await this.rolePermissions.permissionsOfRole(role.id) };
    }

    async list(): Promise<RolePair[]> {
        const tenantId = this.context.tenantId();
        if (tenantId === null) throw new ForbiddenException();
        const rows = await this.roles.listByTenant(tenantId);
        const out: RolePair[] = [];
        for (const role of rows) out.push(await this.withPermissions(role));
        return out;
    }

    async create(dto: RoleDto): Promise<RolePair> {
        const tenantId = this.requireContextTenantId();
        // RoleRequest ScopedUnique (enforced here; see file header parity note).
        if (await this.roles.nameTakenInTenant(dto.name, tenantId, null)) {
            throw validation422({ name: ['The name has already been taken.'] });
        }
        await this.assertPermissionsExist(dto.permission_ids ?? null);

        try {
            const roleId = await this.roles.insertForTenant(tenantId, dto.name);
            if (dto.permission_ids) await this.rolePermissions.sync(roleId, dto.permission_ids.map(Number));
            return this.withPermissions({ id: roleId, name: dto.name });
        } catch (error) {
            if (error instanceof BaseException) throw error;
            throw new BaseException(AUTH_CODES.ROLE_CREATION_FAILED, 400);
        }
    }

    async update(id: string, dto: RoleDto): Promise<RolePair> {
        const record = await this.roles.findFullById(Number(id));
        if (record === null) throw new NotFoundException();
        this.assertNotSuperAdmin(record);
        this.assertWithinContextTenant(record);

        const tenantId = this.requireContextTenantId();
        if (await this.roles.nameTakenInTenant(dto.name, tenantId, record.id)) {
            throw validation422({ name: ['The name has already been taken.'] });
        }
        await this.assertPermissionsExist(dto.permission_ids ?? null);

        try {
            await this.roles.rename(record.id, dto.name);
            if (dto.permission_ids !== undefined && dto.permission_ids !== null) {
                await this.rolePermissions.sync(record.id, dto.permission_ids.map(Number));
            }
            return this.withPermissions({ id: record.id, name: dto.name });
        } catch (error) {
            if (error instanceof BaseException) throw error;
            throw new BaseException(AUTH_CODES.ROLE_UPDATE_FAILED, 400);
        }
    }

    async delete(id: string): Promise<boolean> {
        const record = await this.roles.findFullById(Number(id));
        if (record === null) throw new NotFoundException();
        this.assertNotSuperAdmin(record);
        this.assertWithinContextTenant(record);

        const tenantId = this.requireContextTenantId();
        if (await this.roles.hasAssignedUsers(record.id, tenantId, USER_MORPH_TYPE)) {
            throw new BaseException(AUTH_CODES.ROLE_IN_USE, 422);
        }
        await this.roles.deleteRow(record.id);
        return true;
    }
}
