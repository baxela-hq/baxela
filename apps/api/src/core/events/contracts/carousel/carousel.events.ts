// Port of Modules\Core\Contracts\Events\Carousel\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class CarouselCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly slug: string,
        public readonly is_active: boolean,
        public readonly created_at: string
    ) {
        super();
    }
}

export class CarouselDeletedEvent extends DomainEvent {
    constructor(
        public readonly id: number
    ) {
        super();
    }
}

export class CarouselSlideCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly carousel_id: number,
        public readonly position: number | null,
        public readonly is_active: boolean,
        public readonly url: string | null,
        public readonly target: string | null,
        public readonly created_at: string
    ) {
        super();
    }
}

export class CarouselSlideDeletedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly carousel_id: number
    ) {
        super();
    }
}

export class CarouselSlideUpdatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly carousel_id: number,
        public readonly position: number | null
    ) {
        super();
    }
}

export class CarouselUpdatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly slug: string,
        public readonly is_active: boolean
    ) {
        super();
    }
}
