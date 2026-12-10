// Port of Modules\Core\Contracts\Events\User\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class UserProfileUpdatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly full_name: string,
        public readonly display_name: string | null,
        public readonly bio: string | null,
        public readonly avatar: string | null,
        public readonly gender: string | null,
        public readonly date_of_birth: string | null
    ) {
        super();
    }
}
