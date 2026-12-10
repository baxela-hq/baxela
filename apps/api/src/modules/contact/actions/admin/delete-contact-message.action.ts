// Port of Actions\Admin\ContactMessage\DeleteContactMessageAction.
import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContactMessageDeletedEvent } from '../../../../core/events/contracts/contact/contact.events';
import { DeletionFailedException } from '../../exceptions/contact-message.exception';
import { ContactMessageRepository } from '../../repositories/contact-message.repository';

@Injectable()
export class DeleteContactMessageAction {
    constructor(
        private readonly messages: ContactMessageRepository,
        private readonly events: EventEmitter2,
    ) {}

    async handle(id: string): Promise<void> {
        const record = await this.messages.findOne({ where: { id } });
        if (!record) throw new NotFoundException();

        try {
            await this.messages.delete({ id });
        } catch (error) {
            void error;
            throw new DeletionFailedException();
        }

        this.events.emit(
            ContactMessageDeletedEvent.eventName(),
            new ContactMessageDeletedEvent(Number(record.id)),
        );
    }
}
