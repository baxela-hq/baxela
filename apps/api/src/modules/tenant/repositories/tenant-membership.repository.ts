import { TenantRepository } from '../../../core/db/tenant.repository';
import { TenantMembership } from '../entities/tenant-membership.entity';

export class TenantMembershipRepository extends TenantRepository<TenantMembership> {}