// Store-owned repository (tenant-scoped).
import { TenantRepository } from '../../../core/db/tenant.repository';
import { TenantLanguage } from '../entities/tenant-language.entity';

export class TenantLanguageRepository extends TenantRepository<TenantLanguage> {}