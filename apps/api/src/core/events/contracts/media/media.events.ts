// Port of Modules\Core\Contracts\Events\Media\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class MediaCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly folder_id: number | null,
        public readonly disk: string | null,
        public readonly path: string,
        public readonly filename: string,
        public readonly extension: string | null,
        public readonly mime_type: string,
        public readonly size: string,
        public readonly metadata: string | null,
        public readonly created_at: string
    ) {
        super();
    }
}

export class MediaDeletedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly folder_id: number | null,
        public readonly disk: string | null,
        public readonly path: string,
        public readonly filename: string,
        public readonly extension: string | null,
        public readonly mime_type: string,
        public readonly size: string,
        public readonly metadata: string | null,
        public readonly created_at: string
    ) {
        super();
    }
}
