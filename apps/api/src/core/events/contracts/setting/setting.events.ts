// Port of Modules\Core\Contracts\Events\Setting\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class SettingUpdatedEvent extends DomainEvent {
    constructor() {
        super();
    }
}
