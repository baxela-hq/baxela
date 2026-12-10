// Ports of the tenancy exceptions — codes/http/meta identical to the PHP
// static constructors. All but TenantNotFound are unsafe 500s (programming
// errors); their catalog entries don't exist, so the envelope renders the
// internal_server_error message with the specific code.
import { BaseException } from '../errors/base.exception';
import type { TenantSnapshotDto } from '../gateways/interfaces/tenant.gateway';

/** Identification could not establish a serving tenant (multi-tenancy §3.1). */
export class TenantNotFoundException extends BaseException {
    private constructor(code: string, status: number, reason: string, meta: Record<string, unknown> = {}) {
        super(code, status, { reason, ...meta }, true);
    }

    static unresolved(reason: string, meta: Record<string, unknown> = {}): TenantNotFoundException {
        return new TenantNotFoundException('core.tenant.not_found', 404, reason, meta);
    }

    static suspended(tenant: TenantSnapshotDto): TenantNotFoundException {
        return new TenantNotFoundException('core.tenant.suspended', 403, 'suspended', { tenant: tenant.slug });
    }

    static selectionRequired(memberships: string[]): TenantNotFoundException {
        return new TenantNotFoundException('core.tenant.selection_required', 422, 'selection_required', {
            memberships,
        });
    }

    static noMembership(): TenantNotFoundException {
        return new TenantNotFoundException('core.tenant.membership_required', 403, 'no_membership');
    }
}

/** A tenant-scoped query ran without a tenant context — a bug, never a client error. */
export class TenantContextMissingException extends BaseException {
    constructor(model?: string) {
        super('core.tenant.context_missing', 500, model ? { model } : {}, false);
    }
}

/** A write targeted another store or changed an existing row's tenant — nothing is written. */
export class TenantOwnershipException extends BaseException {
    constructor(model?: string, attempted?: number, expected?: number) {
        super(
            'core.tenant.ownership_violation',
            500,
            Object.fromEntries(
                Object.entries({ model, attempted_tenant_id: attempted, expected_tenant_id: expected }).filter(
                    ([, v]) => v !== undefined && v !== null,
                ),
            ),
            false,
        );
    }
}

/** A central operation was refused (multi-tenancy §6.5) — programming error, never a client outcome. */
export class CentralOperationException extends BaseException {
    private constructor(code: string, meta: Record<string, unknown>) {
        super(code, 500, meta, false);
    }

    static unregistered(operation: string): CentralOperationException {
        return new CentralOperationException('core.central.unregistered_operation', { operation });
    }

    static reasonRequired(operation: string): CentralOperationException {
        return new CentralOperationException('core.central.reason_required', { operation });
    }

    static notAllowedCaller(operation: string, caller: string): CentralOperationException {
        return new CentralOperationException('core.central.caller_not_allowed', { operation, caller });
    }

    static jobNotAllowed(operation: string, job: string): CentralOperationException {
        return new CentralOperationException('core.central.job_not_allowed', { operation, job });
    }
}
