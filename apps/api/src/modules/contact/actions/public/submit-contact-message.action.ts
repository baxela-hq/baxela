// Port of Actions\Public\ContactMessage\SubmitContactMessageAction.
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContactMessageCreatedEvent } from '../../../../core/events/contracts/contact/contact.events';
import type { SubmitContactMessageDto } from '../../dto/submit-contact-message.dto';
import { CONTACT_MESSAGE_STATUS, type ContactMessage } from '../../entities/contact-message.entity';
import { CreationFailedException } from '../../exceptions/contact-message.exception';
import { ContactMessageRepository } from '../../repositories/contact-message.repository';

@Injectable()
export class SubmitContactMessageAction {
    constructor(
        private readonly messages: ContactMessageRepository,
        private readonly events: EventEmitter2,
    ) {}

    async handle(data: SubmitContactMessageDto, ipAddress: string | null): Promise<ContactMessage> {
        let record: ContactMessage;
        try {
            const entity = this.messages.create({
                name: data.name,
                email: data.email,
                phone: data.phone ?? null,
                subject: data.subject,
                content: data.content,
                // Explicit so the model, the event and the response carry the
                // default rather than a null attribute (Laravel parity).
                status: CONTACT_MESSAGE_STATUS.UNREAD,
                ipAddress,
            });
            record = await this.messages.save(entity);
        } catch (error) {
            // report(e) parity: the filter logs 5xx; here we rethrow the safe
            // module exception exactly like Laravel's CreationFailedException.
            void error;
            throw new CreationFailedException();
        }

        this.events.emit(
            ContactMessageCreatedEvent.eventName(),
            new ContactMessageCreatedEvent(
                Number(record.id),
                record.name,
                record.email,
                record.phone,
                record.subject,
                record.content,
                record.status,
                record.ipAddress,
                record.createdAt instanceof Date ? record.createdAt.toISOString() : String(record.createdAt ?? ''),
            ),
        );

        return record;
    }
}
