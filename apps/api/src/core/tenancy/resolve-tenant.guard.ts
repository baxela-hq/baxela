// Port of ResolveTenant (multi-tenancy §3.1) — Stage 2, the first thing
// that runs on the MATCHED route (a Nest guard: after middleware, before
// auth/pipes, with the route's identity metadata available). This is
// identification, never authorization: it may read the principal
// (membership selection, machine tokens) but grants nothing.
//
// Every request starts INACTIVE, whatever the previous one left — the
// context is per-ALS-context in Node; reset() keeps the invariant for
// workers and tests too.
import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as Sentry from '@sentry/nestjs';
import type { TenantSignalCarrier } from './normalize-tenant-request.middleware';
import { ATTR_HOST, ATTR_TENANT_HOST, ATTR_TENANT_ID } from './normalize-tenant-request.middleware';
import { audienceOf, ROUTE_NAME_METADATA, type Audience } from './route-name.decorator';
import { TENANCY_CONFIG } from './tenancy.config';
import { TenantNotFoundException } from './tenancy.exceptions';
import { TenantContextService } from './tenant-context.service';
import { ResolvesMachineTenantService } from './resolves-machine-tenant.service';
import { PrincipalResolver } from '../auth/principal-resolver.service';
import { TenantResolved } from './tenant-resolved.event';
import type { TenantSnapshotDto, TenantGateway } from '../gateways/interfaces/tenant.gateway';
import { GATEWAY_TOKENS } from '../gateways/tokens';
import { GatewayRegistry } from '../gateways/gateway-registry';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Request } from 'express';

@Injectable()
export class ResolveTenantGuard implements CanActivate {
    private readonly logger = new Logger(ResolveTenantGuard.name);

    constructor(
        private readonly reflector: Reflector,
        private readonly gateways: GatewayRegistry,
        private readonly machineTenant: ResolvesMachineTenantService,
        private readonly principals: PrincipalResolver,
        private readonly context: TenantContextService,
        private readonly events: EventEmitter2,
    ) {}

    async canActivate(executionContext: ExecutionContext): Promise<boolean> {
        // Every request starts INACTIVE, including when about to be refused.
        this.context.reset();

        const req = executionContext.switchToHttp().getRequest<TenantSignalCarrier & Request>();
        const routeName = this.reflector.get<string>(ROUTE_NAME_METADATA, executionContext.getHandler()) ?? '';
        const audience = this.audienceFor(routeName);

        if (audience === 'onboarding') {
            // Tenant-neutral audience on registered routes only — it can
            // never become a general bypass of tenant resolution.
            if (!(TENANCY_CONFIG.onboardingRoutes as readonly string[]).includes(routeName)) {
                throw TenantNotFoundException.unresolved('unregistered_onboarding_route', { route: routeName });
            }
        }

        if (audience === 'onboarding' || audience === 'platform') {
            // Tenant-neutral: context stays INACTIVE.
            return true;
        }

        const tenant = await this.resolve(audience, req, req.params as Record<string, string>);

        if (tenant === null) {
            // No store for an unauthenticated caller; their own auth
            // middleware answers. Context is INACTIVE, as it began.
            return true;
        }

        this.context.forTenant(tenant.id);

        // Every log line and Sentry event of this request carries the
        // store it served (§9.7 logging).
        this.logger.log?.(`tenant resolved: ${tenant.id} (${tenant.slug}) for audience ${audience}`);
        Sentry.getCurrentScope().setTag('tenant_id', String(tenant.id));

        // Store-dependent consumers listen for this — Core raises it, modules react.
        this.events.emit(TenantResolved.eventName(), new TenantResolved(tenant, audience));

        return true;
    }

    private audienceFor(routeName: string): Audience {
        try {
            return audienceOf(routeName, TENANCY_CONFIG.platformRoutes);
        } catch {
            // Unclassified/unnamed API route: fail closed.
            throw TenantNotFoundException.unresolved('unclassified_route', {
                route: routeName === '' ? '(unnamed)' : routeName,
            });
        }
    }

    private async resolve(audience: Audience, req: TenantSignalCarrier, params: Record<string, string>): Promise<TenantSnapshotDto | null> {
        const tenants = this.tenants();

        // The webhook audience's route parameter is authoritative (§3.1) —
        // it outranks every header. The parameter is `tenantSlug`.
        const slug = params['tenantSlug'];
        if (audience === 'webhook' && typeof slug === 'string') {
            return this.requireServable(await tenants.findBySlug(slug), 'unknown_webhook_slug');
        }

        if (audience === 'machine') {
            // From the bearer token alone — never a header.
            return this.requireServable(await this.machineTenant.resolve(bearerOf(req)), 'invalid_machine_token');
        }

        const host = stringOrNull(req[ATTR_HOST]);

        if (audience === 'admin') {
            // Priority 1: X-Tenant-Id (admin only). Whether the caller may
            // enter is §3.2's decision.
            const id = req[ATTR_TENANT_ID];
            if (id !== null && id !== undefined) {
                return this.requireIdentified(await tenants.find(id), 'unknown_tenant_id');
            }

            // On a central API host the store comes from the caller's memberships.
            if (this.hostMatches(host, TENANCY_CONFIG.centralHosts)) {
                return this.selectByMembership(req);
            }
        } else if (audience === 'public' || audience === 'user') {
            // Priority 2: X-Tenant-Host (public/user only) — the
            // storefront-forwarded host (§7). Never honored on admin routes.
            const tenantHost = stringOrNull(req[ATTR_TENANT_HOST]);
            const resolved = tenantHost === null ? null : await tenants.resolveByDomain(tenantHost);
            if (resolved !== null) {
                return this.requireServable(resolved, 'suspended_tenant_host');
            }
        }

        // Priority 3: the Host itself (API served on a tenant domain).
        const byHost = host === null ? null : await tenants.resolveByDomain(host);
        if (byHost !== null) {
            return audience === 'admin'
                ? this.requireIdentified(byHost, 'suspended_host')
                : this.requireServable(byHost, 'suspended_host');
        }

        // Priority 4: the fallback list (dev/legacy hosts only).
        if (this.hostMatches(host, TENANCY_CONFIG.fallbackHosts)) {
            const fallback = await tenants.defaultTenant();
            if (fallback !== null) {
                return audience === 'admin'
                    ? this.requireIdentified(fallback, 'suspended_default_tenant')
                    : this.requireServable(fallback, 'suspended_default_tenant');
            }
        }

        throw TenantNotFoundException.unresolved('unknown_host', { host: host ?? '' });
    }

    /**
     * Admin default selection (§3.1): on a central host with no
     * X-Tenant-Id, exactly one active membership selects the store; several
     * need the header; none is refused. Null only for an unauthenticated
     * caller, whose own auth middleware answers.
     *
     * Identification may read the principal; it grants nothing. Auth flows
     * land in K — until then the pre-auth resolver returns null (no
     * membership lists exist), which defers to the auth layer.
     */
    private async selectByMembership(req: TenantSignalCarrier): Promise<TenantSnapshotDto | null> {
        const principal = await this.preAuthPrincipal(req);
        if (principal === null) return null;

        const memberships = await this.tenants().membershipsFor(principal);
        if (memberships.length === 1) {
            // Suspension is §3.2's decision on the admin audience — a
            // super-admin entering to reactivate must still resolve.
            return this.requireIdentified(await this.tenants().find(memberships[0]!.id), 'membership_tenant_missing');
        }
        if (memberships.length === 0) {
            throw TenantNotFoundException.noMembership();
        }
        throw TenantNotFoundException.selectionRequired(memberships.map((m) => m.slug));
    }

    /**
     * Pre-authentication principal resolver (§3.1): resolves the sanctum
     * user from the bearer token WITHOUT granting anything. K owns the
     * full auth flows; this is the identification-only read.
     */
    private async preAuthPrincipal(req: TenantSignalCarrier): Promise<number | null> {
        // Identification-only read of the bearer token's user (Sanctum) — it
        // grants nothing; §3.2 remains the authorization boundary (K, R1-05).
        return this.principals.resolveUserId(bearerOf(req as unknown as Request));
    }

    private tenants(): TenantGateway {
        return this.gateways.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
    }

    private hostMatches(host: string | null, entries: readonly string[]): boolean {
        return host !== null && entries.includes(host);
    }

    /** A suspended store resolves but is not served (§3.1) — public/user/webhook/machine are refused; admin defers to §3.2. */
    private requireServable(tenant: TenantSnapshotDto | null, reason: string): TenantSnapshotDto {
        if (tenant === null) throw TenantNotFoundException.unresolved(reason);
        if (!tenant.suspended) return tenant;
        throw TenantNotFoundException.suspended(tenant);
    }

    /** Admin-audience identification: existence required, suspension not (§3.2 decides). */
    private requireIdentified(tenant: TenantSnapshotDto | null, reason: string): TenantSnapshotDto {
        if (tenant === null) throw TenantNotFoundException.unresolved(reason);
        return tenant;
    }
}

function stringOrNull(value: string | null | undefined): string | null {
    return typeof value === 'string' && value !== '' ? value : null;
}

function bearerOf(req: Request): string | undefined {
    const header = req.headers['authorization'];
    if (!header || !header.startsWith('Bearer ')) return undefined;
    return header.slice('Bearer '.length);
}
