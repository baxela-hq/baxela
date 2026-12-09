// Port of Actions\Admin\ContactMessage\ShowContactMessageAction.
import { Injectable, NotFoundException } from '@nestjs/common';
import type { ContactMessage } from '../../entities/contact-message.entity';
import { ContactMessageRepository } from '../../repositories/contact-message.repository';

@Injectable()
export class ShowContactMessageAction {
    constructor(private readonly messages: ContactMessageRepository) {}

    async handle(id: string): Promise<ContactMessage> {
        const record = await this.messages.findOne({ where: { id } });
        if (!record) throw new NotFoundException();
        return record;
    }
}
