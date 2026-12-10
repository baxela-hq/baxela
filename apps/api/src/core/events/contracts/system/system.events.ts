// Port of Modules\Core\Contracts\Events\System\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

/**
 * Fired when the scheduled queue-depth monitor observes a configured target
 * crossing its depth threshold (gap-B3 D6) — a fresh crossing only: the
 * monitor deduplicates while the depth stays above the threshold and re-fires
 * after recovery, so consumers get crossings, not every five-minute sample.
 */
export class QueueBacklogDetectedEvent extends DomainEvent {
    constructor(
        public readonly connection: string,
        public readonly queue: string,
        public readonly size: number,
        public readonly threshold: number
    ) {
        super();
    }
}
