// Tenant module — port of Modules\Tenant (J.2 completion): 5 tables, the real
// TenantGateway + StoreSelectionGateway, the 19 admin routes + onboarding, the
// 8 CentralOperations handlers (registered here on F's registry), and the
// domain-verification fetcher. AccessGateway is served by the clearly-marked
// dev stand-in until K replaces it.
import { Module, type OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { provideTenantRepository } from '../../core/db/tenant-repository.provider';
import { CentralOperationRegistry } from '../../core/tenancy/central-operations';
import { DevDefaultAccessGateway } from '../../core/gateways/dev-default-access.gateway';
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
import { AdminTenantController } from './controllers/admin/tenant.controller';
import { AdminTenantDomainController } from './controllers/admin/tenant-domain.controller';
import { AdminMembershipController } from './controllers/admin/membership.controller';
import { OnboardingController } from './controllers/onboarding/onboarding.controller';
import {
    AttachTenantDomainAction,
    IssueDomainChallengeAction,
    ListTenantDomainsAction,
    ReleaseTenantDomainAction,
    VerifyTenantDomainAction,
} from './actions/admin/tenant-domain.actions';
import {
    CreateTenantAction,
    DeleteTenantAction,
    ListTenantsAction,
    SetTenantStatusAction,
    ShowTenantAction,
    UpdateTenantAction,
} from './actions/admin/tenant.actions';
import {
    InviteMemberAction,
    ListMembershipsAction,
    RemoveMemberAction,
    SetMemberStatusAction,
    SyncMemberRolesAction,
    TransferOwnershipAction,
} from './actions/admin/membership.actions';
import { ProvisionTenantAction } from './actions/onboarding/provision-tenant.action';
import { DomainVerificationFetcher } from './support/domain-verification';
import { AttachTenantDomainOperation, CreateTenantOperation, DeleteTenantOperation, IssueDomainChallengeOperation, ReleaseTenantDomainOperation, SetTenantStatusOperation, UpdateTenantOperation, VerifyTenantDomainOperation } from './operations/tenant.operations';
// Side-effect: register the `tenant` error catalog.
import './exceptions/lang/errors';

@Module({
    imports: [TypeOrmModule.forFeature([Tenant, TenantDomain, TenantMembership, TenantLanguage, TenantCurrency])],
    controllers: [AdminTenantController, AdminTenantDomainController, AdminMembershipController, OnboardingController],
    providers: [
        provideTenantRepository(TenantTenantRepository, Tenant),
        provideTenantRepository(TenantDomainRepository, TenantDomain),
        provideTenantRepository(TenantMembershipRepository, TenantMembership),
        provideTenantRepository(TenantLanguageRepository, TenantLanguage),
        provideTenantRepository(TenantCurrencyRepository, TenantCurrency),
        TenantGatewayImpl,
        StoreSelectionGatewayImpl,
        { provide: DomainVerificationFetcher, useValue: new DomainVerificationFetcher() },
        DevDefaultAccessGateway,
        ListTenantsAction,
        CreateTenantAction,
        ShowTenantAction,
        UpdateTenantAction,
        SetTenantStatusAction,
        DeleteTenantAction,
        ListTenantDomainsAction,
        AttachTenantDomainAction,
        ReleaseTenantDomainAction,
        IssueDomainChallengeAction,
        VerifyTenantDomainAction,
        ListMembershipsAction,
        InviteMemberAction,
        SetMemberStatusAction,
        RemoveMemberAction,
        SyncMemberRolesAction,
        TransferOwnershipAction,
        ProvisionTenantAction,
    ],
})
export class TenantModule implements OnModuleInit {
    constructor(
        private readonly registry: CentralOperationRegistry,
        private readonly createTenant: CreateTenantAction,
        private readonly updateTenant: UpdateTenantAction,
        private readonly setStatus: SetTenantStatusAction,
        private readonly deleteTenant: DeleteTenantAction,
        private readonly attachDomain: AttachTenantDomainAction,
        private readonly releaseDomain: ReleaseTenantDomainAction,
        private readonly issueChallenge: IssueDomainChallengeAction,
        private readonly verifyDomain: VerifyTenantDomainAction,
    ) {}

    onModuleInit(): void {
        this.registry.register('CreateTenantOperation', {
            handler: (op) => this.createTenant.execute(op as unknown as CreateTenantOperation),
            callers: [CreateTenantAction.name],
            jobs: [],
        });
        this.registry.register('UpdateTenantOperation', {
            handler: (op) => this.updateTenant.execute(op as unknown as UpdateTenantOperation),
            callers: [UpdateTenantAction.name],
            jobs: [],
        });
        this.registry.register('SetTenantStatusOperation', {
            handler: (op) => this.setStatus.execute(op as unknown as SetTenantStatusOperation),
            callers: [SetTenantStatusAction.name],
            jobs: [],
        });
        this.registry.register('DeleteTenantOperation', {
            handler: (op) => this.deleteTenant.execute(op as unknown as DeleteTenantOperation),
            callers: [DeleteTenantAction.name],
            jobs: [],
        });
        this.registry.register('AttachTenantDomainOperation', {
            handler: (op) => this.attachDomain.execute(op as unknown as AttachTenantDomainOperation),
            callers: [AttachTenantDomainAction.name],
            jobs: [],
        });
        this.registry.register('ReleaseTenantDomainOperation', {
            handler: (op) => this.releaseDomain.execute(op as unknown as ReleaseTenantDomainOperation),
            callers: [ReleaseTenantDomainAction.name],
            jobs: [],
        });
        this.registry.register('IssueDomainChallengeOperation', {
            handler: (op) => this.issueChallenge.execute(op as unknown as IssueDomainChallengeOperation),
            callers: [IssueDomainChallengeAction.name],
            jobs: [],
        });
        this.registry.register('VerifyTenantDomainOperation', {
            handler: (op) => this.verifyDomain.execute(op as unknown as VerifyTenantDomainOperation),
            callers: [VerifyTenantDomainAction.name],
            jobs: [],
        });
    }
}