// Port of User\Onboarding\ProvisionTenantAction (§6.5 Category 3). Tenant-
// neutral: the request context stays INACTIVE while the tenant/domain rows
// are written; the owner membership is written under runForTenant() with the
// id this flow just created, so the caller never supplies a tenant.
import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { AccessGateway } from '../../../../core/gateways/interfaces/access.gateway';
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
    ) {}

    async handle(actorId: number, data: { name: string; slug: string }): Promise<Tenant> {
        const limit = Math.max(1, Number(process.env['TENANCY_MAX_TENANTS_PER_USER'] ?? 3));
        const base = (process.env['TENANCY_SUBDOMAIN_BASE'] ?? 'localhost').trim().toLowerCase();
        const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');

        try {
            const owned = await this.memberships.find({ where: { userId: actorId, isOwner: true } });
            if (owned.length >= limit) throw new OnboardingLimitReachedException(limit);

            const email = (await access.getUserEmailsByIds([actorId]))[String(actorId)] ?? null;
            const tenant = await this.tenants.save(
                this.tenants.create({ name: data.name, slug: data.slug, email, status: 'active' }),
            );

            if (base !== '') {
                await this.domains.save(
                    this.domains.create({
                        tenantId: Number(tenant.id),
                        domain: `${data.slug}.${base}`,
                        status: 'verified',
                        isPrimary: true,
                        verifiedAt: new Date(),
                    }),
                );
            }

            await this.context.runForTenant(Number(tenant.id), async () => {
                await this.memberships.save(
                    this.memberships.create({
                        tenantId: Number(tenant.id),
                        userId: actorId,
                        status: 'active',
                        isOwner: true,
                        joinedAt: new Date(),
                    }),
                );
                const ownerRoleId = await access.seedTenantRoles(Number(tenant.id));
                await access.assignTenantRole(actorId, Number(tenant.id), ownerRoleId);
            });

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