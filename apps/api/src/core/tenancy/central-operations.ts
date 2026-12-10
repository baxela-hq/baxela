// Ports of CentralOperation + CentralOperationRegistry + CentralOperations
// (multi-tenancy §6.5) — the ONLY public entry to MODE_CENTRAL. Central
// mode is reserved for cross-store reads and platform-tier writes;
// everything passes through run(), which enforces:
//   - the operation must be registered (J registers concrete operations);
//   - the calling class must be one of its authorized callers;
//   - a reason is mandatory and recorded;
//   - the operation and its success audit record commit together.
// A refused attempt writes no audit row but is logged. TenantContext's
// central()/runCentral() stay @internal (enforced by lint + review).
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource } from 'typeorm';
import { CentralOperationException } from './tenancy.exceptions';
import { TenantContextService, TENANT_MODE } from './tenant-context.service';
import { CentralOperationRunEvent } from '../events/contracts/tenant/tenant.events';
import { getRequestContext } from '../context/request-context';

/** A named central operation (J's concrete operations extend this). */
export abstract class CentralOperation {
    static operationName(): string {
        return this.name;
    }

    operationName(): string {
        return this.constructor.name;
    }
}

export interface CentralOperationDefinition {
    /** The operation handler (container-resolved instance method). */
    handler: (operation: never) => Promise<unknown>;
    /** Fully-qualified class names allowed to invoke run() with it. */
    callers: readonly string[];
    /** Job classes allowed to carry this operation id in a payload (§6.1). */
    jobs: readonly string[];
}

@Injectable()
export class CentralOperationRegistry {
    private readonly definitions = new Map<string, CentralOperationDefinition>();

    register(operationId: string, definition: CentralOperationDefinition): void {
        if (this.definitions.has(operationId)) {
            throw new Error(`CentralOperationRegistry: duplicate registration for ${operationId}`);
        }
        this.definitions.set(operationId, definition);
    }

    definition(operationId: string): CentralOperationDefinition {
        const definition = this.definitions.get(operationId);
        if (!definition) {
            throw CentralOperationException.unregistered(operationId);
        }
        return definition;
    }

    has(operationId: string): boolean {
        return this.definitions.has(operationId);
    }
}

const TENANCY_FILE_MARKER = '/core/tenancy/';

@Injectable()
export class CentralOperationsService {
    private readonly logger = new Logger(CentralOperationsService.name);

    constructor(
        private readonly context: TenantContextService,
        private readonly registry: CentralOperationRegistry,
        private readonly dataSource: DataSource,
        private readonly events: EventEmitter2,
    ) {}

    async run<T extends CentralOperation>(operation: T, reason: string): Promise<unknown> {
        let definition: CentralOperationDefinition;
        let caller: string;
        try {
            [definition, caller] = this.admit(operation, reason);
        } catch (e) {
            const meta = e instanceof CentralOperationException ? (e as CentralOperationException).meta : {};
            this.logger.warn(
                `Central operation refused: ${JSON.stringify({ ...meta, reason_given: reason.trim(), actor_id: actorId() })}`,
            );
            throw e;
        }

        const trimmed = reason.trim();

        // A CLI has no tenant to inherit after runCentral() restores the
        // context. Audit its operation while MODE_CENTRAL is still active;
        // a request keeps its existing tenant-owned audit row (§6.5).
        const auditInsideCentral = this.context.mode() === TENANT_MODE.INACTIVE;

        try {
            // One transaction for the operation and its audit record: a
            // handler's own transaction nests as a savepoint.
            return await this.dataSource.transaction(async () => {
                const result = await this.context.runCentral(operation.operationName(), async () => {
                    const inner = await definition.handler(operation as never);
                    if (auditInsideCentral) {
                        this.events.emit(
                            CentralOperationRunEvent.eventName(),
                            this.runEvent(operation, trimmed, caller, 'succeeded'),
                        );
                    }
                    return inner;
                });

                // Still inside the transaction: a failed audit must roll
                // the operation back.
                if (!auditInsideCentral) {
                    this.events.emit(
                        CentralOperationRunEvent.eventName(),
                        this.runEvent(operation, trimmed, caller, 'succeeded'),
                    );
                }
                return result;
            });
        } catch (e) {
            // The attempt itself stays on the record, written after the
            // rollback — unless recording is what failed.
            this.recordFailedAttempt(operation, trimmed, caller, auditInsideCentral);
            throw e;
        }
    }

    private admit(operation: CentralOperation, reason: string): [CentralOperationDefinition, string] {
        if (reason.trim() === '') {
            throw CentralOperationException.reasonRequired(operation.operationName());
        }

        const definition = this.registry.definition(operation.operationName());
        const caller = this.caller();

        if (!definition.callers.includes(caller)) {
            throw CentralOperationException.notAllowedCaller(operation.operationName(), caller);
        }

        return [definition, caller];
    }

    /**
     * The first stack frame outside this kernel's tenancy directory is the
     * caller (debug_backtrace parity). Dist compiles without minification,
     * so class names survive.
     */
    private caller(): string {
        const stack = new Error().stack ?? '';
        for (const line of stack.split('\n')) {
            // Skip frames inside this kernel's tenancy directory.
            if (line.includes(TENANCY_FILE_MARKER) || line.includes('central-operations')) continue;
            if (line.includes('node:')) continue;
            const match = /at\s+(?:async\s+)?([\w$.]+)\s*\(/.exec(line);
            if (!match) continue;
            // Class-name identity (Laravel `static::class` parity): stable
            // across source maps and dist. "CreateTenantAction.handle" -> the
            // class is the second-to-last segment.
            const parts = match[1]!.split('.');
            if (parts.length < 2) continue;
            const cls = parts[parts.length - 2]!;
            if (cls === 'Object' || cls === 'Promise' || cls === 'Array') continue;
            return cls;
        }
        return '(unknown)';
    }

    private runEvent(operation: CentralOperation, reason: string, caller: string, outcome: string): CentralOperationRunEvent {
        return new CentralOperationRunEvent(
            operation.operationName(), // operation (class name)
            operation.operationName(), // operation_id (the registry key — same id until J splits them)
            reason,
            caller,
            outcome,
            actorId(),
        );
    }

    private recordFailedAttempt(operation: CentralOperation, reason: string, caller: string, auditInsideCentral: boolean): void {
        try {
            const event = this.runEvent(operation, reason, caller, 'failed');
            if (auditInsideCentral) {
                this.context.runCentral(operation.operationName(), () => {
                    this.events.emit(CentralOperationRunEvent.eventName(), event);
                });
            } else {
                this.events.emit(CentralOperationRunEvent.eventName(), event);
            }
        } catch {
            // recording must never mask the original failure
        }
    }
}

function actorId(): number | null {
    return getRequestContext()?.actorId ?? null;
}
