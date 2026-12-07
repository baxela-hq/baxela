// Port of Modules\Core\Contracts\Events\Inventory\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class StockDecreasedEvent extends DomainEvent {
    constructor(
        public readonly variant_id: number,
        public readonly quantity: number
    ) {
        super();
    }
}

export class StockDepletedEvent extends DomainEvent {
    constructor(
        public readonly variant_id: number
    ) {
        super();
    }
}

export class StockIncreasedEvent extends DomainEvent {
    constructor(
        public readonly variant_id: number,
        public readonly quantity: number
    ) {
        super();
    }
}
