// Tenant module — port of Modules\Tenant. Phase J (this slice): the 5
// installation/store tables, the real TenantGateway + StoreSelectionGateway
// (identification finalized end-to-end), and the default-tenant seeder.
// Admin controller/action surface + onboarding + CentralOperations handlers
// land as a follow-up on this branch (see the completion note).
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { provideTenantRepository } from '../../core/db/tenant-repository.provider';
import { Tenant } from './entities/tenant.entity';
import { TenantDomain } from './entities/tenant-domain.entity';
import { TenantMembership } from './entities/tenant-membership.entity';
import { TenantLanguage } from './entities/tenant-language.entity';
import { TenantCurrency } from './entities/tenant-currency.entity';
import { TenantTenantRepository } from './repositories/tenant.repository';
import { TenantDomainRepository } from './repositories/tenant-domain.repository';
import { TenantMembershipRepository } from './repositories/tenant-membership.repository';
import { TenantLanguageRepository } from './repositories/tenant-language.repository';
import { TenantCurrencyRepository } from './repositories/tenant-currency.repository';
import { TenantGatewayImpl } from './gateways/tenant.gateway.impl';
import { StoreSelectionGatewayImpl } from './gateways/store-selection.gateway.impl';
// Side-effect: register the `tenant` error catalog.
import './exceptions/lang/errors';

@Module({
    imports: [
        TypeOrmModule.forFeature([Tenant, TenantDomain, TenantMembership, TenantLanguage, TenantCurrency]),
    ],
    providers: [
        provideTenantRepository(TenantTenantRepository, Tenant),
        provideTenantRepository(TenantDomainRepository, TenantDomain),
        provideTenantRepository(TenantMembershipRepository, TenantMembership),
        provideTenantRepository(TenantLanguageRepository, TenantLanguage),
        provideTenantRepository(TenantCurrencyRepository, TenantCurrency),
        TenantGatewayImpl,
        StoreSelectionGatewayImpl,
    ],
})
export class TenantModule {}