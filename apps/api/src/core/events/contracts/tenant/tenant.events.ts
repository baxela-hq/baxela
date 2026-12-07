// Port of Modules\Core\Contracts\Events\Tenant\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent, type MustBeAudited } from "../../domain-event";

/**
 * A registered central operation ran, or was attempted (multi-tenancy
 * §6.5). Audited on every outcome, refused attempts included — the trail
 * must show who ran what across stores, and why.
 * 
 * MustBeAudited: on success the record is written inside the operation's
 * transaction, so an operation can never take effect unaudited.
 */
export class CentralOperationRunEvent extends DomainEvent implements MustBeAudited {
    readonly _mustBeAudited = true as const;
    constructor(
        public readonly operation: string,
        public readonly operation_id: string,
        public readonly reason: string,
        public readonly caller: string,
        public readonly outcome: string,
        public readonly actor_id: number | null
    ) {
        super();
    }
}

/**
 * A committed idempotency claim has no stored response. Audited for
 * operator review (multi-tenancy §6.6, rows 76/97/111); the raw key and
 * claim token are deliberately not part of the payload.
 */
export class IdempotencyUnresolvedEvent extends DomainEvent implements MustBeAudited {
    readonly _mustBeAudited = true as const;
    constructor(
        public readonly claim_id: number,
        public readonly tenant_id: number,
        public readonly reason: string
    ) {
        super();
    }
}

/**
 * A user provisioned their own store through self-service onboarding
 * (multi-tenancy §6.5, Category 3). Creating a store changes the
 * platform, so the event is audited like an admin mutation.
 */
export class TenantProvisionedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly slug: string,
        public readonly name: string,
        public readonly owner_id: number
    ) {
        super();
    }
}
