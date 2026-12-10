// Port of Modules\Core\Support\Tenancy\TenantContext (multi-tenancy §2).
// One logical singleton, three explicit modes, no implicit "no tenant
// means see everything":
//   INACTIVE (default) — tenant-scoped queries THROW
//   TENANT             — normal request/job mode; scope filters by tenant
//   CENTRAL            — only cross-store mode, solely via CentralOperations
// Laravel keeps this in a process singleton (one php-fpm request per
// process). Node serves many concurrent requests per process, so the state
// lives in E's ALS store instead — per async context, same invariants.
// Outside any request/job (CLI), a process-global fallback store applies,
// which matches Laravel's CLI behavior (sequential, one context).
import { Injectable } from '@nestjs/common';
import { patchRequestContext, getRequestContext } from '../context/request-context';
import type { TenantSnapshotDto } from '../gateways/interfaces/tenant.gateway';
import { GATEWAY_TOKENS } from '../gateways/tokens';
import { GatewayRegistry } from '../gateways/gateway-registry';

export const TENANT_MODE = {
    INACTIVE: 0,
    TENANT: 1,
    CENTRAL: 2,
} as const;

export type TenantMode = (typeof TENANT_MODE)[keyof typeof TENANT_MODE];

export interface TenantContextState {
    mode: TenantMode;
    tenantId: number | null;
    snapshot: TenantSnapshotDto | null;
    centralOperation: string | null;
    /** §6.1 queue lifecycle stack — per async context, nested sync jobs unwind in order. */
    snapshots: TenantContextState[];
}

interface ContextWithTenancy {
    tenancy?: TenantContextState;
}

/** CLI fallback — the only store when no ALS context is active. */
const globalState: TenantContextState = freshState();

function freshState(): TenantContextState {
    return { mode: TENANT_MODE.INACTIVE, tenantId: null, snapshot: null, centralOperation: null, snapshots: [] };
}

function store(): TenantContextState {
    const ctx = getRequestContext() as (ReturnType<typeof getRequestContext> & ContextWithTenancy) | undefined;
    if (ctx) {
        ctx.tenancy ??= freshState();
        return ctx.tenancy;
    }
    return globalState;
}

@Injectable()
export class TenantContextService {
    constructor(private readonly gateways: GatewayRegistry) {}

    /** @internal resolver guard, queue lifecycle, CentralOperations only */
    forTenant(id: number): void {
        this.restore(store(), { mode: TENANT_MODE.TENANT, tenantId: id, snapshot: null, centralOperation: null });
    }

    /** @internal CentralOperations only */
    central(operationId: string): void {
        this.restore(store(), { mode: TENANT_MODE.CENTRAL, tenantId: null, snapshot: null, centralOperation: operationId });
    }

    deactivate(): void {
        this.restore(store(), { mode: TENANT_MODE.INACTIVE, tenantId: null, snapshot: null, centralOperation: null });
    }

    /** Full reset: no mode, no tenant, no snapshot stack, no central operation. */
    reset(): void {
        this.deactivate();
        store().snapshots = [];
    }

    mode(): TenantMode {
        return store().mode;
    }

    /** Null unless in tenant mode. */
    tenantId(): number | null {
        return store().mode === TENANT_MODE.TENANT ? store().tenantId : null;
    }

    /** The resolved tenant's identity — null unless in tenant mode. */
    async tenant(): Promise<TenantSnapshotDto | null> {
        const s = store();
        if (s.mode !== TENANT_MODE.TENANT) return null;
        if (s.snapshot === null) {
            const gateway = this.gateways.resolve<import('../gateways/interfaces/tenant.gateway').TenantGateway>(
                GATEWAY_TOKENS.TENANT,
                'TenantGateway',
            );
            s.snapshot = s.tenantId !== null ? await gateway.find(s.tenantId) : null;
        }
        return s.snapshot;
    }

    /** The operation behind the current central run — null outside central mode. */
    centralOperation(): string | null {
        return store().mode === TENANT_MODE.CENTRAL ? store().centralOperation : null;
    }

    /** Run fn as the given tenant; restore the exact previous state in finally (nested-safe). */
    runForTenant<T>(id: number, fn: () => T): T {
        return this.runWith({ mode: TENANT_MODE.TENANT, tenantId: id, snapshot: null, centralOperation: null }, fn);
    }

    /** @internal CentralOperations only */
    runCentral<T>(operationId: string, fn: () => T): T {
        return this.runWith({ mode: TENANT_MODE.CENTRAL, tenantId: null, snapshot: null, centralOperation: operationId }, fn);
    }

    /** Cache key prefix: "t{id}:" in tenant mode, empty otherwise. */
    cachePrefix(): string {
        const s = store();
        return s.mode === TENANT_MODE.TENANT ? `t${s.tenantId}:` : '';
    }

    /** @internal queue lifecycle listeners only */
    pushSnapshot(): void {
        store().snapshots.push(this.capture(store()));
    }

    /** @internal queue lifecycle listeners only */
    popSnapshot(): void {
        const previous = store().snapshots.pop();
        if (previous) this.restore(store(), previous);
    }

    private capture(s: TenantContextState): TenantContextState {
        return { mode: s.mode, tenantId: s.tenantId, snapshot: s.snapshot, centralOperation: s.centralOperation, snapshots: [] };
    }

    private restore(target: TenantContextState, state: Omit<TenantContextState, 'snapshots'>): void {
        target.mode = state.mode;
        target.tenantId = state.tenantId;
        target.snapshot = state.snapshot;
        target.centralOperation = state.centralOperation;
    }

    private runWith<T>(next: Omit<TenantContextState, 'snapshots'>, fn: () => T): T {
        const s = store();
        const previous = this.capture(s);
        this.restore(s, next);
        try {
            return fn();
        } finally {
            this.restore(s, previous);
        }
    }
}

/** Standalone helpers for hot paths that must not inject the service (query scopes). */
export function currentTenancyState(): TenantContextState {
    return store();
}

export { patchRequestContext };
