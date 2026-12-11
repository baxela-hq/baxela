// Port of Modules\Core\Http\Middleware\PermissionMiddleware (lines 29-57).
// Fail-closed: every route reaching this guard must carry an admin route name
// (`api.{module}.admin.{resource}(.{action})*`); the permission is derived from
// it (`Str::after($name, 'api.')`). Authorization is two-layered (multi-tenancy
// §3.2): the store is EARNED first (AuthorizeTenantAccess), then the route
// permission is checked under the matching spatie team (context.tenantId()),
// with the super-admin bypass handled inside AccessGateway.userCan (Gate::before).
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { getRequestContext } from '../../../core/context/request-context';
import { AuthorizeTenantAccess } from '../support/authorize-tenant-access';
import { CaslAbilityFactory } from '../support/casl-ability.factory';
import { audienceFor, routeNameOf } from './guard-support';

const ADMIN_ROUTE_NAME = /^api\.[^.]+\.admin\.[^.]+(\.[^.]+)*$/;

@Injectable()
export class PermissionGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly authorize: AuthorizeTenantAccess,
        private readonly abilities: CaslAbilityFactory,
    ) {}

    async canActivate(ctx: ExecutionContext): Promise<boolean> {
        const audience = audienceFor(ctx, this.reflector);
        if (audience !== 'admin') return true;

        // Auth::check() — the token guard already 401'd an unauthenticated
        // admin request; a missing principal here is still 403 (Laravel).
        const actorId = getRequestContext()?.actorId ?? null;
        if (actorId === null) throw new ForbiddenException();

        const name = routeNameOf(ctx, this.reflector);
        if (!ADMIN_ROUTE_NAME.test(name)) throw new ForbiddenException();

        const permission = name.slice('api.'.length);

        await this.authorize.assertAdminAccess(actorId);

        // RBAC via the CASL factory (§5 team context); the super-admin
        // bypass is encoded in the ability (Gate::before equivalent).
        const ability = await this.abilities.forUser(actorId);
        if (!ability.can(permission, 'all')) throw new ForbiddenException();

        return true;
    }
}
