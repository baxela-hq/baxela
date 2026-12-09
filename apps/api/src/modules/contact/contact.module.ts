// Contact module — port of Modules\Contact (ContactServiceProvider +
// module.json + routes). Registers the tenant repositories, actions,
// controllers and the transfer participant; imports the error catalog for
// its side-effect registration (module::errors.* resolution).
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { provideTenantRepository } from '../../core/db/tenant-repository.provider';
import { ContactMessage } from './entities/contact-message.entity';
import { NewsletterSubscriber } from './entities/newsletter-subscriber.entity';
import { ContactMessageRepository } from './repositories/contact-message.repository';
import { NewsletterSubscriberRepository } from './repositories/newsletter-subscriber.repository';
import { DeleteContactMessageAction } from './actions/admin/delete-contact-message.action';
import { ListContactMessageAction } from './actions/admin/list-contact-message.action';
import { ShowContactMessageAction } from './actions/admin/show-contact-message.action';
import { UpdateContactMessageStatusAction } from './actions/admin/update-contact-message-status.action';
import { DeleteNewsletterSubscriberAction } from './actions/admin/delete-newsletter-subscriber.action';
import { ListNewsletterSubscriberAction } from './actions/admin/list-newsletter-subscriber.action';
import { UpdateNewsletterSubscriberStatusAction } from './actions/admin/update-newsletter-subscriber-status.action';
import { SubmitContactMessageAction } from './actions/public/submit-contact-message.action';
import { SubscribeNewsletterAction } from './actions/public/subscribe-newsletter.action';
import { AdminContactMessageController } from './controllers/admin/contact-message.controller';
import { AdminNewsletterSubscriberController } from './controllers/admin/newsletter-subscriber.controller';
import { PublicContactMessageController } from './controllers/public/contact-message.controller';
import { PublicNewsletterSubscriberController } from './controllers/public/newsletter-subscriber.controller';
import { ContactTransfer } from './transfer/contact-transfer';
// Side-effect: register the `contact` error catalog (registerErrorCatalog).
import './exceptions/lang/errors';

@Module({
    imports: [TypeOrmModule.forFeature([ContactMessage, NewsletterSubscriber])],
    controllers: [
        PublicContactMessageController,
        PublicNewsletterSubscriberController,
        AdminContactMessageController,
        AdminNewsletterSubscriberController,
    ],
    providers: [
        provideTenantRepository(ContactMessageRepository, ContactMessage),
        provideTenantRepository(NewsletterSubscriberRepository, NewsletterSubscriber),
        SubmitContactMessageAction,
        SubscribeNewsletterAction,
        ListContactMessageAction,
        ShowContactMessageAction,
        UpdateContactMessageStatusAction,
        DeleteContactMessageAction,
        ListNewsletterSubscriberAction,
        UpdateNewsletterSubscriberStatusAction,
        DeleteNewsletterSubscriberAction,
        ContactTransfer,
    ],
    exports: [ContactTransfer],
})
export class ContactModule {}
