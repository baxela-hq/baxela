// Tenant-owned repository (mechanism 1). All reads/writes carry the tenant
// predicate + write-stamp; the module never touches the raw Repository.
import { TenantRepository } from '../../../core/db/tenant.repository';
import { ContactMessage } from '../entities/contact-message.entity';

export class ContactMessageRepository extends TenantRepository<ContactMessage> {}
