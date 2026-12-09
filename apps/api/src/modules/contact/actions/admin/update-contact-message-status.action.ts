// Port of Actions\Admin\ContactMessage\UpdateContactMessageStatusAction.
import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContactMessageStatusUpdatedEvent } from '../../../../core/events/contracts/contact/contact.events';
import type { UpdateContactMessageStatusDto } from '../../dto/update-contact-message-status.dto';
import type { ContactMessage } from '../../entities/contact-message.entity';
import { StatusUpdateFailedException } from '../../exceptions/contact-message.exception';
import { ContactMessageRepository } from '../../repositories/contact-message.repository';

@Injectable()
export class UpdateContactMessageStatusAction {
    constructor(
        private readonly messages: ContactMessageRepository,
        private readonly events: EventEmitter2,
    ) {}

    async handle(id: string, data: UpdateContactMessageStatusDto): Promise<ContactMessage> {
        const record = await this.messages.findOne({ where: { id } });
        if (!record) throw new NotFoundException();

        let saved: ContactMessage;
        try {
            record.status = data.status;
            saved = await this.messages.save(record);
        } catch (error) {
            void error;
            throw new StatusUpdateFailedException();
        }

        this.events.emit(
            ContactMessageStatusUpdatedEvent.eventName(),
            new ContactMessageStatusUpdatedEvent(Number(saved.id), saved.status),
        );
        return saved;
    }
}
