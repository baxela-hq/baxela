// Port of Modules\Core\Support\Tenancy\AuthorizeTenantAccess (multi-tenancy
// §3.2 — the authorization boundary). Identification (J/F) grants nothing;
// this is where the resolved tenant is EARNED:
//   - MODE_TENANT required, else 403 core.tenant.membership_required (fail
//     closed — an admin route without a resolved store is a bug).
//   - platform super-admin bypass returns early (suspended stores included —
//     reactivation is exactly this path).
//   - otherwise an ACTIVE membership in the resolved store, read per request
//     (revocation takes effect on the next request).
//   - a suspended store denies its members (403 core.tenant.suspended).
import { Injectable } from '@nestjs/common';
import { TenantContextService, TENANT_MODE } from '../../../core/tenancy/tenant-context.service';
import { TenantNotFoundException } from '../../../core/tenancy/tenancy.exceptions';
import { GatewayRegistry } from '../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../core/gateways/tokens';
import type { AccessGateway } from '../../../core/gateways/interfaces/access.gateway';
import type { TenantGateway } from '../../../core/gateways/interfaces/tenant.gateway';

@Injectable()
export class AuthorizeTenantAccess {
    constructor(
        private readonly context: TenantContextService,
        private readonly registry: GatewayRegistry,
    ) {}

    /** @returns the resolved tenant id (the permission team context, §5). */
    async assertAdminAccess(userId: number): Promise<number> {
        if (this.context.mode() !== TENANT_MODE.TENANT || this.context.tenantId() === null) {
            throw TenantNotFoundException.noMembership();
        }
        const tenantId = this.context.tenantId() as number;

        const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');
        if (await access.isPlatformSuperAdmin(userId)) return tenantId;

        const tenants = this.registry.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
        if (!(await tenants.isMembershipActive(userId, tenantId))) {
            throw TenantNotFoundException.noMembership();
        }

        const tenant = await this.context.tenant();
        if (tenant !== null && tenant.suspended) {
            throw TenantNotFoundException.suspended(tenant);
        }
        return tenantId;
    }
}
