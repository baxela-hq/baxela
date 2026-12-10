// Port of User\Account\{MeAction, SignOutAction}.
import { Injectable } from '@nestjs/common';
import { PrincipalResolver } from '../../../../core/auth/principal-resolver.service';
import { TokenService } from '../../../../core/auth/token.service';
import { getRequestContext } from '../../../../core/context/request-context';
import { AuthUserRepository, type AuthUserRow } from '../../repositories/user.repository';

@Injectable()
export class MeAction {
    constructor(private readonly users: AuthUserRepository) {}

    async handle(): Promise<AuthUserRow | null> {
        const actorId = getRequestContext()?.actorId ?? null;
        return actorId === null ? null : this.users.findAuthById(actorId);
    }
}

@Injectable()
export class SignOutAction {
    constructor(
        private readonly principals: PrincipalResolver,
        private readonly tokens: TokenService,
    ) {}

    /** Delete the CURRENT access token (SignOutAction). Returns whether one was deleted. */
    async handle(bearer: string | undefined): Promise<boolean> {
        const token = await this.principals.findTokenRow(bearer);
        if (token === null) return false;
        await this.tokens.revoke(token.id);
        return true;
    }
}
