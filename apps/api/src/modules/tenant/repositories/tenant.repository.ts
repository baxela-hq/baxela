// Installation-level repository (platformTier) — read for identification.
import { TenantRepository } from '../../../core/db/tenant.repository';
import { Tenant } from '../entities/tenant.entity';

export class TenantTenantRepository extends TenantRepository<Tenant> {}