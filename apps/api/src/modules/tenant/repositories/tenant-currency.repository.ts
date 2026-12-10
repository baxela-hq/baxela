// Store-owned repository (tenant-scoped).
import { TenantRepository } from '../../../core/db/tenant.repository';
import { TenantCurrency } from '../entities/tenant-currency.entity';

export class TenantCurrencyRepository extends TenantRepository<TenantCurrency> {}