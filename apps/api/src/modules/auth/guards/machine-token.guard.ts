// EnsureMachineToken equivalent (K, R1-10). Bearer-only (never a session):
// reject a missing/unknown/expired token, a wildcard ('*') token, or an
// inactive owner — with the RAW 401 body, not the envelope. The per-route
// ability check happens at the endpoint (auth:sanctum:ability equivalent).
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrincipalResolver } from '../../../core/auth/principal-resolver.service';
import { AuthUserRepository } from '../repositories/user.repository';
import { MachineTokenRejectedException } from '../exceptions/machine-token-rejected.exception';
import { audienceFor, bearerOf } from './guard-support';

@Injectable()
export class MachineTokenGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly principals: PrincipalResolver,
        private readonly users: AuthUserRepository,
    ) {}

    async canActivate(ctx: ExecutionContext): Promise<boolean> {
        const audience = audienceFor(ctx, this.reflector);
        if (audience !== 'machine') return true;

        const req = ctx.switchToHttp().getRequest<Request>();
        const bearer = bearerOf(req);
        if (bearer === undefined) throw new MachineTokenRejectedException();

        // findTokenRow already rejects unknown/expired tokens.
        const token = await this.principals.findTokenRow(bearer);
        if (token === null) throw new MachineTokenRejectedException();

        // Wildcard tokens are refused at mint time; refuse them here too
        // (defense in depth — gap-C2 D14).
        if (token.abilities.includes('*')) throw new MachineTokenRejectedException();

        const owner = await this.users.isActiveById(Number(token.tokenableId));
        if (!owner) throw new MachineTokenRejectedException();

        return true;
    }
}
