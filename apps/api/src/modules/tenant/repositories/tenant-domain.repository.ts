import { TenantRepository } from '../../../core/db/tenant.repository';
import { TenantDomain } from '../entities/tenant-domain.entity';

export class TenantDomainRepository extends TenantRepository<TenantDomain> {}