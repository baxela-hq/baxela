// Port of User\Onboarding\ProvisionTenantAction (§6.5 Category 3). Tenant-
// neutral: the request context stays INACTIVE while the tenant/domain rows
// are written; the owner membership is written under runForTenant() with the
// id this flow just created, so the caller never supplies a tenant.
// ONE transaction (K leftover e): the quota check runs under the user-row
// lock (lockUser parity — a bare SELECT … FOR UPDATE on the tx connection;
// the gateway's lockUser cannot join an ambient transaction), so concurrent
// onboardings of the same user serialize. seedTenantRoles/assignTenantRole
// are idempotent gateway writes and escape the tx (documented).
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { AccessGateway } from '../../../../core/gateways/interfaces/access.gateway';
import { TenantProvisionedEvent } from '../../../../core/events/contracts/tenant/tenant.events';
import type { Tenant } from '../../entities/tenant.entity';
import { TenantTenantRepository } from '../../repositories/tenant.repository';
import { TenantDomainRepository } from '../../repositories/tenant-domain.repository';
import { TenantMembershipRepository } from '../../repositories/tenant-membership.repository';
import { DomainInUseException, TenantSlugTakenException } from '../../exceptions/tenant.exception';
import { OnboardingLimitReachedException, ProvisioningFailedException } from '../../exceptions/membership.exception';

@Injectable()
export class ProvisionTenantAction {
    constructor(
        private readonly tenants: TenantTenantRepository,
        private readonly domains: TenantDomainRepository,
        private readonly memberships: TenantMembershipRepository,
        private readonly context: TenantContextService,
        private readonly registry: GatewayRegistry,
        private readonly events: EventEmitter2,
    ) {}

    async handle(actorId: number, data: { name: string; slug: string }): Promise<Tenant> {
        const limit = Math.max(1, Number(process.env['TENANCY_MAX_TENANTS_PER_USER'] ?? 3));
        const base = (process.env['TENANCY_SUBDOMAIN_BASE'] ?? 'localhost').trim().toLowerCase();
        const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');

        try {
            const tenant = await this.tenants.manager.transaction(async (m) => {
                // lockUser parity on the transaction's connection (the gateway
                // method cannot join an ambient tx): serializes every
                // onboarding of the same user while the quota is checked.
                await m.query(`SELECT id FROM auth_users WHERE id = $1 FOR UPDATE`, [actorId]);

                const owned = await this.memberships.fork(m).find({ where: { userId: actorId, isOwner: true } });
                if (owned.length >= limit) throw new OnboardingLimitReachedException(limit);

                const email = (await access.getUserEmailsByIds([actorId]))[String(actorId)] ?? null;
                const tenantsTx = this.tenants.fork(m);
                const created = await tenantsTx.save(
                    tenantsTx.create({ name: data.name, slug: data.slug, email, status: 'active' }),
                );

                if (base !== '') {
                    const domainsTx = this.domains.fork(m);
                    await domainsTx.save(
                        domainsTx.create({
                            tenantId: Number(created.id),
                            domain: `${data.slug}.${base}`,
                            status: 'verified',
                            isPrimary: true,
                            verifiedAt: new Date(),
                        }),
                    );
                }

                await this.context.runForTenant(Number(created.id), async () => {
                    const membershipsTx = this.memberships.fork(m);
                    await membershipsTx.save(
                        membershipsTx.create({
                            tenantId: Number(created.id),
                            userId: actorId,
                            status: 'active',
                            isOwner: true,
                            joinedAt: new Date(),
                        }),
                    );
                    const ownerRoleId = await access.seedTenantRoles(Number(created.id));
                    await access.assignTenantRole(actorId, Number(created.id), ownerRoleId);
                });

                return created;
            });

            this.events.emit(
                TenantProvisionedEvent.eventName(),
                new TenantProvisionedEvent(Number(tenant.id), tenant.slug, tenant.name, actorId),
            );
            return tenant;
        } catch (error) {
            if (error instanceof OnboardingLimitReachedException) throw error;
            const message = error instanceof Error ? error.message : '';
            if (/_slug_unique/.test(message)) throw new TenantSlugTakenException();
            if (/_domain_unique/.test(message)) throw new DomainInUseException();
            throw new ProvisioningFailedException();
        }
    }
}