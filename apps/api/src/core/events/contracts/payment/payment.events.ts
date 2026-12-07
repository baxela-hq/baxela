// Port of Modules\Core\Contracts\Events\Payment\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

/**
 * A committed mutation of payment-driver credentials (marketplace P5.2
 * D6/F5) — dispatched only after the database transaction commits. The
 * payload carries the driver and the affected key NAMES; credential
 * values (plaintext or ciphertext) never enter the event.
 */
export class PaymentCredentialsUpdatedEvent extends DomainEvent {
    constructor(
        public readonly driver: string,
        public readonly keys: unknown[],
        public readonly action: string
    ) {
        super();
    }
}

export class PaymentFailedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly amount: number,
        public readonly status: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}

export class PaymentInitiatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly amount: number,
        public readonly method: string,
        public readonly status: string
    ) {
        super();
    }
}

/**
 * The gateway reversed a refund it had previously completed (Adyen
 * REFUNDED_REVERSED, a late REFUND_FAILED on a finalized refund): the
 * ledger row is terminal `reversed` and the order accounting has been
 * restored from the success-only ledger sums.
 */
export class PaymentRefundReversedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly payment_id: number,
        public readonly order_id: number,
        public readonly amount: number,
        public readonly transaction_id: string,
        public readonly restored_accounting: boolean,
        public readonly locale: string
    ) {
        super();
    }
}

export class PaymentRefundedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly payment_id: number,
        public readonly order_id: number,
        public readonly amount: number,
        public readonly full: boolean,
        public readonly transaction_id: string,
        public readonly status: string,
        public readonly locale: string
    ) {
        super();
    }
}

export class PaymentSucceededEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly amount: number,
        public readonly status: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}

/**
 * Fired once per SUCCESSFUL refund finalization, after the finalize
 * transaction commits (gap-B1 D10/D15: at-least-once intent; the crash
 * window between commit and dispatch is closed by reconciliation, not
 * an outbox). Distinct from OrderRefundedEvent, which is an
 * order-status transition that only fires on the full-refund crossing.
 * 
 * The refund-backed credit-note listener keys its idempotency on
 * refund_uuid. Note (execution deviation from the plan's payload
 * sketch): order_code is resolved by the listener from order_id — one
 * indexed lookup — instead of being fetched cross-module at every
 * dispatch site.
 */
export class RefundFinalizedEvent extends DomainEvent {
    constructor(
        public readonly payment_id: number,
        public readonly order_id: number,
        public readonly refund_uuid: string,
        public readonly amount_minor: number,
        public readonly currency_code: string,
        public readonly reason: string | null = null,
        public readonly locale: string | null = null
    ) {
        super();
    }
}
