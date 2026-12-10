// Port of Modules\Core\Contracts\Events\Order\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

/**
 * Fired once a credit note's PDF artifact reaches ready (gap-B1 Phase
 * 4): mirrors InvoiceReadyEvent — the email attaches the stored bytes,
 * so it can only fire after generation succeeded. Carries the artifact
 * coordinates so listeners never import Order models.
 */
export class CreditNoteReadyEvent extends DomainEvent {
    constructor(
        public readonly credit_note_id: number,
        public readonly user_id: number,
        public readonly order_code: string,
        public readonly credit_note_number: string,
        public readonly invoice_number: string,
        public readonly pdf_disk: string,
        public readonly pdf_path: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}

/**
 * Fired once a document's PDF artifact reaches ready (gap-B1 Phase 3):
 * the email notification attaches the STORED bytes, so it can only be
 * sent after generation succeeded. Delivery is the listener's concern —
 * a notification failure never re-issues or re-numbers the document.
 * 
 * Carries everything the notification needs — including the artifact's
 * storage coordinates — so no listener has to reach into the Order
 * module's models (cross-module discipline: contracts only).
 */
export class InvoiceReadyEvent extends DomainEvent {
    constructor(
        public readonly invoice_id: number,
        public readonly user_id: number,
        public readonly order_code: string,
        public readonly invoice_number: string,
        public readonly pdf_disk: string,
        public readonly pdf_path: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}

export class OrderCancelledEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly order_code: string,
        public readonly status: string,
        public readonly reason: string | null = null,
        public readonly locale: string | null = null
    ) {
        super();
    }
}

export class OrderCompletedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly order_code: string,
        public readonly status: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}

export class OrderCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly order_code: string,
        public readonly status: string,
        public readonly total_amount: number,
        public readonly expires_at: string,
        public readonly created_at: string,
        public readonly locale: string | null = null,
        public readonly currency_id: number | null = null,
        public readonly display_currency_code: string | null = null,
        public readonly display_fx_rate: string | null = null
    ) {
        super();
    }
}

export class OrderPaidEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly order_code: string,
        public readonly status: string,
        public readonly payment_status: string,
        public readonly total_amount: number,
        public readonly locale: string | null = null,
        public readonly currency_id: number | null = null,
        public readonly display_currency_code: string | null = null,
        public readonly display_fx_rate: string | null = null
    ) {
        super();
    }
}

export class OrderPendingEvent extends DomainEvent {
    constructor() {
        super();
    }
}

export class OrderRefundedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly order_code: string,
        public readonly payment_status: string,
        public readonly total_amount: number,
        public readonly locale: string | null = null,
        public readonly currency_id: number | null = null,
        public readonly display_currency_code: string | null = null,
        public readonly display_fx_rate: string | null = null
    ) {
        super();
    }
}

export class OrderReturnApprovedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly order_code: string,
        public readonly user_id: number,
        public readonly status: string,
        public readonly locale: string
    ) {
        super();
    }
}

export class OrderReturnCancelledEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly order_code: string,
        public readonly user_id: number,
        public readonly status: string,
        public readonly locale: string
    ) {
        super();
    }
}

export class OrderReturnCompletedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly order_code: string,
        public readonly user_id: number,
        public readonly status: string,
        public readonly locale: string
    ) {
        super();
    }
}

export class OrderReturnReceivedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly order_code: string,
        public readonly user_id: number,
        public readonly status: string,
        public readonly stock_restored: boolean,
        public readonly locale: string
    ) {
        super();
    }
}

export class OrderReturnRejectedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly order_code: string,
        public readonly user_id: number,
        public readonly status: string,
        public readonly locale: string
    ) {
        super();
    }
}

export class OrderReturnRequestedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly order_code: string,
        public readonly user_id: number,
        public readonly status: string,
        public readonly reason: string | null,
        public readonly locale: string
    ) {
        super();
    }
}

export class OrderReturnShippedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly order_code: string,
        public readonly user_id: number,
        public readonly status: string,
        public readonly tracking_number: string | null,
        public readonly locale: string
    ) {
        super();
    }
}

export class OrderShippedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly order_code: string,
        public readonly status: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}
