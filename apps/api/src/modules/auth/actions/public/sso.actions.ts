// Ports of the E2 SSO handoff: IssueBuilderTicketController (inline in
// Laravel) + RedeemBuilderTicketAction. The ticket proves the identity the
// ADMIN panel authenticated (2FA included) — no second factor is challenged;
// the store bound at mint time must still be earned (§3.2) at redeem time.
import { Injectable } from '@nestjs/common';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { AccessGateway } from '../../../../core/gateways/interfaces/access.gateway';
import type { TenantGateway } from '../../../../core/gateways/interfaces/tenant.gateway';
import { SsoTicketInvalidException } from '../../exceptions/auth.exception';
import { AuthUserRepository } from '../../repositories/user.repository';
import { BuilderTicketService } from '../../support/sso/builder-ticket.service';
import { CompleteAuthenticationAction } from './complete-authentication.action';

@Injectable()
export class IssueBuilderTicketAction {
    constructor(private readonly tickets: BuilderTicketService) {}

    /** IssueBuilderTicketController: bind the caller to their active store. */
    async handle(userId: number, tenantId: number): Promise<{ ticket: string; expires_in: number }> {
        return this.tickets.issue(userId, tenantId);
    }
}

export interface RedeemResult {
    userId: number;
    email: string;
    token: string;
    device_is_new: boolean;
}

@Injectable()
export class RedeemBuilderTicketAction {
    constructor(
        private readonly tickets: BuilderTicketService,
        private readonly users: AuthUserRepository,
        private readonly complete: CompleteAuthenticationAction,
        private readonly registry: GatewayRegistry,
    ) {}

    async handle(ticket: string): Promise<RedeemResult> {
        // Burned before any account work, whether the redeem succeeds or fails.
        const payload = await this.tickets.consume(ticket);
        if (payload === null) throw new SsoTicketInvalidException();

        const user = await this.users.findFullById(payload.user_id);
        if (user === null || !user.is_active) throw new SsoTicketInvalidException();

        const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');
        const tenants = this.registry.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
        const stillEarned =
            (await access.isPlatformSuperAdmin(payload.user_id)) ||
            (await tenants.isMembershipActive(payload.user_id, payload.tenant_id));
        if (!stillEarned) throw new SsoTicketInvalidException();

        // A fixed device name: repeated redeems replace their own prior token.
        const context = { device_name: 'baxela-builder-sso', remember: false };
        const subject = { id: payload.user_id, email: user.email, isActive: user.is_active };
        const result = await this.complete.begin(subject, context);
        this.complete.dispatchEvents(subject, context, result.device_is_new);

        return { userId: payload.user_id, email: user.email, token: result.token, device_is_new: result.device_is_new };
    }
}
