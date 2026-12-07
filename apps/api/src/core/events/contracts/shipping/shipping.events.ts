// Port of Modules\Core\Contracts\Events\Shipping\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class ShipmentCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly status: string,
        public readonly carrier_name: string | null,
        public readonly tracking_number: string | null,
        public readonly tracking_url: string | null,
        public readonly shipped_at: string | null,
        public readonly delivered_at: string | null
    ) {
        super();
    }
}

export class ShipmentDeliveredEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly status: string,
        public readonly carrier_name: string | null,
        public readonly tracking_number: string | null,
        public readonly tracking_url: string | null,
        public readonly shipped_at: string | null,
        public readonly delivered_at: string | null
    ) {
        super();
    }
}

export class ShipmentShippedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly order_id: number,
        public readonly status: string,
        public readonly carrier_name: string | null,
        public readonly tracking_number: string | null,
        public readonly tracking_url: string | null,
        public readonly shipped_at: string | null,
        public readonly delivered_at: string | null
    ) {
        super();
    }
}
