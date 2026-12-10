// auth:sanctum equivalent (K). Runs AFTER ResolveTenantGuard (registration
// order). For admin/user/onboarding audiences a valid, unexpired bearer token
// whose owner is a user is REQUIRED — otherwise http.401 (Laravel's
// Authenticate middleware). public/machine/webhook/platform audiences are
// handled elsewhere (machine has its own guard; webhook is at AA).
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrincipalResolver } from '../../../core/auth/principal-resolver.service';
import { patchRequestContext } from '../../../core/context/request-context';
import { audienceFor, bearerOf } from './guard-support';

@Injectable()
export class AuthTokenGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly principals: PrincipalResolver,
    ) {}

    async canActivate(ctx: ExecutionContext): Promise<boolean> {
        const audience = audienceFor(ctx, this.reflector);
        // Laravel wraps machine routes in `auth:sanctum` too (a machine token
        // IS a Sanctum token) — see Webhooks/routes/api/machine.php:16.
        if (audience !== 'admin' && audience !== 'user' && audience !== 'onboarding' && audience !== 'machine') {
            return true;
        }

        const req = ctx.switchToHttp().getRequest<Request>();
        const userId = await this.principals.resolveUserId(bearerOf(req));
        if (userId === null) throw new UnauthorizedException();

        // The principal is identification data; authorization (§3.2 +
        // PermissionGuard) is what earns the store.
        patchRequestContext({ actorId: userId });
        return true;
    }
}
