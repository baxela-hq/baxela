// Tenant-owned repository (mechanism 1).
import { TenantRepository } from '../../../core/db/tenant.repository';
import { NewsletterSubscriber } from '../entities/newsletter-subscriber.entity';

export class NewsletterSubscriberRepository extends TenantRepository<NewsletterSubscriber> {}
