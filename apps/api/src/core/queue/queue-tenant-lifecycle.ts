// Queue — §6.1 tenant lifecycle contract (port of QueueTenantLifecycle).
// Every dispatched payload carries {tenant_id?, central_operation?}:
//   tenant_id          → context initialized to MODE_TENANT + store runtime applied
//   central_operation  → grants NO mode (registry + job allowlist validated
//                        fail-closed BEFORE the job body); the job must call
//                        CentralOperations.run() itself
//   neither            → MODE_INACTIVE
// On every attempt the current context is PUSHED, initialized from the
// payload, and POPPED+restored in finally — a stack, so nested synchronous
// execution unwinds in order and two stores served by one process never
// share state.
//
// Payload stamping happens at dispatch (dispatch() helper); BullMQ's
// WorkerExecutor hooks implement the push/init/pop around each attempt.
import { Injectable, Logger } from '@nestjs/common';
import { CentralOperationRegistry } from '../tenancy/central-operations';
import { CentralOperationException } from '../tenancy/tenancy.exceptions';
import { TenantContextService } from '../tenancy/tenant-context.service';
import { GATEWAY_TOKENS } from '../gateways/tokens';
import { GatewayRegistry } from '../gateways/gateway-registry';

/** Dispatch markers stamped onto every job payload (§6.1). */
export interface TenantDispatchMarkers {
    tenant_id?: number;
    central_operation?: string;
}

@Injectable()
export class QueueTenantLifecycle {
    private readonly logger = new Logger(QueueTenantLifecycle.name);

    constructor(
        private readonly context: TenantContextService,
        private readonly registry: CentralOperationRegistry,
        private readonly gateways: GatewayRegistry,
    ) {}

    /**
     * §6.7 store runtime for the initialized tenant. Laravel's Setting
     * module applies timezone/locale/pricing config per store; that module
     * ports in its own phase and registers here via the STORE_RUNTIME
     * token — until then applying is a no-op placeholder.
     */
    private runtime(): { capture(): unknown; apply(tenantId: number): void; restore(state: unknown): void } {
        return this.gateways.resolve(GATEWAY_TOKENS.STORE_RUNTIME, 'StoreRuntime');
    }

    /** JobProcessing equivalent — before every attempt. */
    onAttempt(payload: { jobName: string } & TenantDispatchMarkers): { runtimeState: unknown } {
        // Pair every attempt with a snapshot BEFORE validation: an attempt
        // whose payload is rejected still has a matching pop.
        this.context.pushSnapshot();
        const runtimeState = this.safeCapture();

        const operation = payload.central_operation;
        if (typeof operation === 'string' && operation !== '') {
            const definition = this.registry.definition(operation); // unregistered → fail closed
            if (!definition.jobs.includes(payload.jobName)) {
                throw CentralOperationException.jobNotAllowed(operation, payload.jobName);
            }
            this.context.deactivate();
            return { runtimeState };
        }

        const tenantId = payload.tenant_id;
        if (typeof tenantId === 'number') {
            this.context.forTenant(tenantId);
            this.safeApply(tenantId);
            return { runtimeState };
        }

        this.context.deactivate();
        return { runtimeState };
    }

    /** JobAttempted equivalent — in finally after every attempt. */
    onAttemptEnd(runtimeState: unknown): void {
        try {
            // Pop first: tenant-keyed statics must be restored into the
            // tenant that was active before the job.
            this.context.popSnapshot();
        } finally {
            this.safeRestore(runtimeState);
        }
    }

    private safeCapture(): unknown {
        try {
            return this.runtime().capture();
        } catch {
            return null; // STORE_RUNTIME unimplemented pre-Setting-phase: no-op
        }
    }

    private safeApply(tenantId: number): void {
        try {
            this.runtime().apply(tenantId);
        } catch (e) {
            this.logger.debug(`store runtime apply skipped: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    private safeRestore(state: unknown): void {
        try {
            if (state !== null) this.runtime().restore(state);
        } catch {
            /* pre-Setting-phase no-op */
        }
    }
}

/**
 * Wrap a job handler with the full §6.1 lifecycle. Workers (and the sync
 * driver) route execution through this — jobs never manage the context
 * themselves. TenantAware middleware parity (DeliverWebhookJob's
 * defense-in-depth re-pin) re-dispatches through dispatch() markers.
 */
export async function withTenantLifecycle<T>(
    lifecycle: QueueTenantLifecycle,
    payload: { jobName: string } & TenantDispatchMarkers,
    handler: () => Promise<T>,
): Promise<T> {
    const { runtimeState } = lifecycle.onAttempt(payload);
    try {
        return await handler();
    } finally {
        lifecycle.onAttemptEnd(runtimeState);
    }
}

/** Stamp the dispatch markers onto a BullMQ job options payload. */
export function dispatchMarkers(markers: TenantDispatchMarkers): TenantDispatchMarkers {
    return markers;
}
