// Port of Modules\Core\Contracts\Events\Catalog\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent, type MustBeAudited } from "../../domain-event";

export class ProductActivatedEvent extends DomainEvent {
    constructor() {
        super();
    }
}

export class ProductCommentApprovedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly product_id: number,
        public readonly user_id: number,
        public readonly parent_id: number | null,
        public readonly body: string,
        public readonly rating: number | null,
        public readonly status: string,
        public readonly created_at: string,
        public readonly updated_at: string
    ) {
        super();
    }
}

export class ProductCommentCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly product_id: number,
        public readonly user_id: number,
        public readonly parent_id: number | null,
        public readonly body: string,
        public readonly rating: number | null,
        public readonly status: string,
        public readonly created_at: string,
        public readonly updated_at: string
    ) {
        super();
    }
}

export class ProductCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly title: string,
        public readonly slug: string,
        public readonly content: string,
        public readonly description: string | null,
        public readonly base_price: number,
        public readonly type: string,
        public readonly status: string,
        public readonly created_at: string,
        public readonly updated_at: string
    ) {
        super();
    }
}

export class ProductDeactivatedEvent extends DomainEvent {
    constructor() {
        super();
    }
}

export class ProductDeletedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly title: string,
        public readonly slug: string,
        public readonly content: string,
        public readonly description: string,
        public readonly base_price: number,
        public readonly type: string,
        public readonly status: string,
        public readonly created_at: string,
        public readonly updated_at: string
    ) {
        super();
    }
}

export class ProductUpdatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly title: string,
        public readonly slug: string,
        public readonly content: string,
        public readonly description: string | null,
        public readonly base_price: number,
        public readonly type: string,
        public readonly status: string,
        public readonly created_at: string,
        public readonly updated_at: string
    ) {
        super();
    }
}

/**
 * An operator released a search worker's open admissions by decree
 * (postgres-migration §3.2.2, `catalog:search:assume-dead`) — for a
 * worker whose death /proc evidence cannot prove. Audited on EVERY
 * outcome, including the ones that release nothing: the trail must show
 * the refused attempts too.
 * 
 * The payload key is deliberately `instance_token`, not `token`: the
 * audit redaction blanks any key named `token`, and the token IS the
 * record of what was acted on.
 */
export class SearchAdmissionOverrideEvent extends DomainEvent implements MustBeAudited {
    readonly _mustBeAudited = true as const;
    constructor(
        public readonly instance_token: string,
        public readonly outcome: string,
        public readonly released: number,
        public readonly reason: string,
        public readonly operator: string,
        public readonly boot_id: string | null,
        public readonly pid: number | null,
        public readonly process_start_time: string | null,
        public readonly occurred_at: string
    ) {
        super();
    }
}
