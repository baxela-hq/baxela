// Ports of the session actions: Admin\User\{ListUserSessions,
// RevokeUserSession, RevokeAllUserSessions} + User\Account\{ListSessions,
// DestroySession, DestroyAllSessions}. Foreign session ids 404 (scoped
// queries — existence never leaks).
import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { PersonalAccessToken } from '../../../../core/auth/personal-access-token.entity';
import { TokenService } from '../../../../core/auth/token.service';
import { PrincipalResolver } from '../../../../core/auth/principal-resolver.service';
import { UserSessionRevokedEvent, UserSessionsRevokedEvent } from '../../../../core/events/contracts/auth/auth.events';
import { getRequestContext } from '../../../../core/context/request-context';
import { AuthUserRepository } from '../../repositories/user.repository';
import { TwoFactorChallengeService } from '../../support/two-factor-challenge.service';
import type { Tx } from '../../support/tx';

@Injectable()
export class SessionActions {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly tokens: TokenService,
        private readonly principals: PrincipalResolver,
        private readonly challenges: TwoFactorChallengeService,
        private readonly events: EventEmitter2,
    ) {}

    /** The caller's current token id (SessionResource::is_current), or null. */
    async currentTokenId(bearer: string | undefined): Promise<string | null> {
        const row = await this.principals.findTokenRow(bearer);
        return row === null ? null : String(row.id);
    }

    /** ListUserSessionsAction / ListSessionsAction — id DESC. */
    async listForUser(userId: number): Promise<PersonalAccessToken[]> {
        const user = await this.users.findFullById(userId);
        if (user === null) throw new NotFoundException();
        return this.tokens.listForUser(userId);
    }

    /** RevokeUserSessionAction (admin): scoped delete + audit event. */
    async revokeForUser(userId: number, tokenId: string): Promise<boolean> {
        const user = await this.users.findFullById(userId);
        if (user === null) throw new NotFoundException();

        const deleted = await this.tokens.deleteForUserById(userId, tokenId);
        if (!deleted) throw new NotFoundException();

        this.events.emit(
            UserSessionRevokedEvent.eventName(),
            new UserSessionRevokedEvent(userId, user.email, Number(tokenId), getRequestContext()?.actorId ?? null),
        );
        return true;
    }

    /** DestroySessionAction (own): scoped to the caller's tokens. */
    async destroyOwn(userId: number, tokenId: string): Promise<boolean> {
        const deleted = await this.tokens.deleteForUserById(userId, tokenId);
        if (!deleted) throw new NotFoundException();
        return true;
    }

    /** RevokeAllUserSessionsAction (admin): tx {user lock → delete tokens →
     * invalidate 2FA challenges}; event after commit (D9/D17). */
    async revokeAllForUser(userId: number): Promise<number> {
        const [user, count] = await this.users.manager.transaction(async (m: Tx) => {
            const found = await this.users.findFullById(userId);
            if (found === null) throw new NotFoundException();
            await m.query(`SELECT id FROM auth_users WHERE id = $1 FOR UPDATE`, [userId]);
            const deleted = await this.tokens.deleteAllForUser('Modules\\Auth\\Models\\User', userId, m);
            await this.challenges.invalidateAllForUserTx(m, userId);
            return [found, deleted] as const;
        });

        this.events.emit(
            UserSessionsRevokedEvent.eventName(),
            new UserSessionsRevokedEvent(userId, user.email, count, getRequestContext()?.actorId ?? null),
        );
        return count;
    }

    /** DestroyAllSessionsAction (own, "sign out everywhere"). */
    async destroyAllOwn(userId: number): Promise<number> {
        return this.tokens.deleteAllForUser('Modules\\Auth\\Models\\User', userId);
    }
}
