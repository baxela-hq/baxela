// Port of Actions\Admin\NewsletterSubscriber\DeleteNewsletterSubscriberAction.
import { Injectable, NotFoundException } from '@nestjs/common';
import { NewsletterSubscriberRepository } from '../../repositories/newsletter-subscriber.repository';

@Injectable()
export class DeleteNewsletterSubscriberAction {
    constructor(private readonly subscribers: NewsletterSubscriberRepository) {}

    async handle(id: string): Promise<void> {
        const record = await this.subscribers.findOne({ where: { id } });
        if (!record) throw new NotFoundException();
        await this.subscribers.delete({ id });
    }
}
