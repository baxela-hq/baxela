// Ports of Admin\User\* actions (AbstractUserAction guards included).
// Role-assignment guard: only a platform super-admin may grant/strip the
// super-admin role (§5, team-immune check). Unique email is case-insensitive
// (UserRequest LOWER rule) — enforced here with the 422 envelope.
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { hashSync } from 'bcryptjs';
import { BaseException } from '../../../../core/errors/base.exception';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { AccessGateway } from '../../../../core/gateways/interfaces/access.gateway';
import { ROLES } from '../../module';
import type { AdminUserDto } from '../../dto/admin.dto';
import { AuthUserRepository, type AdminUserRow } from '../../repositories/user.repository';
import { AuthRoleRepository } from '../../repositories/role.repository';
import { ModelHasRoleRepository } from '../../repositories/model-has-role.repository';
import { USER_MORPH_TYPE } from '../../support/platform-role-assignment';
import { AdminAccountActions } from './account.actions';
import type { RolePair } from '../../mappers/admin.mapper';
import { getRequestContext } from '../../../../core/context/request-context';

export interface AdminUserListQuery {
    filters: Record<string, unknown>;
    sort: string[];
    page: number;
    perPage: number;
}

function taken422(): BaseException {
    return new BaseException('http.422', 422, { errors: { email: ['The email has already been taken.'] } });
}
function validation422(fieldErrors: Record<string, string[]>): BaseException {
    return new BaseException('http.422', 422, { errors: fieldErrors });
}
function invalidFilter400(): BaseException {
    return new BaseException('http.400', 400);
}

@Injectable()
export class AdminUserActions {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly roles: AuthRoleRepository,
        private readonly modelHasRoles: ModelHasRoleRepository,
        private readonly account: AdminAccountActions,
        private readonly context: TenantContextService,
        private readonly registry: GatewayRegistry,
    ) {}

    private async assertRoleAssignmentAllowed(roleIds: number[], targetId: number | null): Promise<void> {
        const actorId = getRequestContext()?.actorId ?? null;
        const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');
        if (actorId !== null && (await access.isPlatformSuperAdmin(actorId))) return;

        const names = await this.roles.namesByIds(roleIds);
        const grantsSuperAdmin = names.includes(ROLES.SUPER_ADMIN);
        const targetIsSuperAdmin = targetId !== null && (await access.isPlatformSuperAdmin(targetId));
        if (grantsSuperAdmin || targetIsSuperAdmin) throw new ForbiddenException();
    }

    private async assertRolesExist(roleIds: number[] | null | undefined): Promise<void> {
        if (!roleIds) return;
        for (let i = 0; i < roleIds.length; i++) {
            if (!(await this.roles.existsById(roleIds[i]!))) {
                throw validation422({ [`role_ids.${i}`]: ['The selected role ids is invalid.'] });
            }
        }
    }

    private async present(user: AdminUserRow): Promise<{ user: AdminUserRow; roles: RolePair[] }> {
        const tenantId = this.context.tenantId() ?? 0;
        return { user, roles: await this.account.rolesWithPermissions(Number(user.id), tenantId) };
    }

    async show(id: string): Promise<{ user: AdminUserRow; roles: RolePair[] }> {
        const user = await this.users.findFullById(Number(id));
        if (user === null) throw new NotFoundException();
        return this.present(user);
    }

    async create(dto: AdminUserDto): Promise<{ user: AdminUserRow; roles: RolePair[] }> {
        if (!dto.password) {
            throw validation422({ password: ['The password field is required.'] });
        }
        if (await this.users.emailTakenByOther(dto.email, null)) throw taken422();
        await this.assertRolesExist(dto.role_ids ?? null);

        const tenantId = this.context.tenantId();
        const userId = await this.users.insertAdminUser({
            email: dto.email,
            passwordHash: hashSync(dto.password, 12),
            isActive: Boolean(dto.is_active),
            comment: dto.comment ?? null,
            verifiedNow: Boolean(dto.is_active),
        });

        if (dto.role_ids) {
            await this.assertRoleAssignmentAllowed(dto.role_ids.map(Number), null);
            if (tenantId !== null) {
                await this.modelHasRoles.syncRoles(userId, tenantId, dto.role_ids.map(Number), USER_MORPH_TYPE);
            }
        }
        return this.show(String(userId));
    }

    async update(id: string, dto: AdminUserDto): Promise<{ user: AdminUserRow; roles: RolePair[] }> {
        const existing = await this.users.findFullById(Number(id));
        if (existing === null) throw new NotFoundException();

        if (await this.users.emailTakenByOther(dto.email, Number(id))) throw taken422();
        await this.assertRolesExist(dto.role_ids ?? null);

        const stampVerified = Boolean(dto.is_active) && !existing.is_active;
        await this.users.updateAdminUser(Number(id), {
            email: dto.email,
            isActive: Boolean(dto.is_active),
            comment: dto.comment ?? null,
            passwordHash: dto.password ? hashSync(dto.password, 12) : undefined,
            stampVerified,
        });

        if (dto.role_ids !== undefined && dto.role_ids !== null) {
            await this.assertRoleAssignmentAllowed(dto.role_ids.map(Number), Number(id));
            const tenantId = this.context.tenantId();
            if (tenantId !== null) {
                await this.modelHasRoles.syncRoles(Number(id), tenantId, dto.role_ids.map(Number), USER_MORPH_TYPE);
            }
        }
        return this.show(id);
    }

    async delete(id: string): Promise<boolean> {
        const existing = await this.users.findFullById(Number(id));
        if (existing === null) throw new NotFoundException();
        await this.users.query(`DELETE FROM auth_users WHERE id = $1`, [Number(id)]);
        return true;
    }

    /**
     * ListUserAction (spatie QueryBuilder): filters id/email/is_active/roles,
     * sort id only, PRIMARY id DESC, paginate(10).
     */
    async list(query: AdminUserListQuery): Promise<{ items: Array<{ user: AdminUserRow; roles: RolePair[] }>; total: number; perPage: number; currentPage: number }> {
        const allowedFilters = new Set(['id', 'email', 'is_active', 'roles']);
        for (const key of Object.keys(query.filters)) {
            if (!allowedFilters.has(key)) throw invalidFilter400();
        }
        for (const sort of query.sort) {
            const field = sort.replace(/^-/, '');
            if (field !== 'id') throw invalidFilter400();
        }

        const tenantId = this.context.tenantId() ?? 0;
        const where: string[] = [];
        const params: unknown[] = [];
        const f = query.filters;
        if (f['id'] !== undefined) { params.push(Number(f['id'])); where.push(`u.id = $${params.length}`); }
        if (f['email'] !== undefined) { params.push(`%${String(f['email'])}%`); where.push(`u.email LIKE $${params.length}`); }
        if (f['is_active'] !== undefined) {
            const v = f['is_active'] === 'true' || f['is_active'] === true || f['is_active'] === '1';
            params.push(v); where.push(`u.is_active = $${params.length}`);
        }
        if (f['roles'] !== undefined) {
            const names = (Array.isArray(f['roles']) ? f['roles'] : [f['roles']]).map(String);
            params.push(USER_MORPH_TYPE, tenantId, names);
            where.push(`EXISTS (SELECT 1 FROM auth_model_has_roles mhr JOIN auth_roles r ON r.id = mhr.role_id
                                 WHERE mhr.model_id = u.id AND mhr.model_type = $${params.length - 2}
                                   AND mhr.tenant_id = $${params.length - 1} AND r.name = ANY($${params.length}::varchar[]))`);
        }
        const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

        const countRows = (await this.users.query(
            `SELECT count(*)::int AS n FROM auth_users u ${whereSql}`,
            params,
        )) as Array<{ n: number }>;
        const total = countRows[0]!.n;

        const perPage = Math.min(100, Math.max(1, query.perPage || 10));
        const page = Math.max(1, query.page || 1);
        const rows = (await this.users.query(
            `SELECT u.id, u.email, u.email_verified_at, u.is_active, u.comment, u.created_at, u.updated_at
             FROM auth_users u ${whereSql} ORDER BY u.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, perPage, (page - 1) * perPage],
        )) as Array<Record<string, unknown>>;

        const items: Array<{ user: AdminUserRow; roles: RolePair[] }> = [];
        for (const row of rows) {
            const user = row as unknown as AdminUserRow;
            items.push({ user, roles: await this.account.rolesWithPermissions(Number(user.id), tenantId) });
        }
        return { items, total, perPage, currentPage: page };
    }
}
