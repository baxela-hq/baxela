// Port of Modules\Tenant\Gateways\StoreSelectionGateway (§6.7.1) — the store's
// enabled language/currency ids. Rows are store-owned, so every read runs
// inside the requested tenant (the id argument never widens a query).
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { GatewayRegistry } from '../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../core/gateways/tokens';
import { TenantContextService } from '../../../core/tenancy/tenant-context.service';
import { TenantLanguageRepository } from '../repositories/tenant-language.repository';
import { TenantCurrencyRepository } from '../repositories/tenant-currency.repository';

export interface StoreSelectionGateway {
    enabledLanguageIds(tenantId: number): Promise<number[]>;
    enabledCurrencyIds(tenantId: number): Promise<number[]>;
}

@Injectable()
export class StoreSelectionGatewayImpl implements StoreSelectionGateway, OnModuleInit {
    constructor(
        private readonly registry: GatewayRegistry,
        private readonly languages: TenantLanguageRepository,
        private readonly currencies: TenantCurrencyRepository,
        private readonly context: TenantContextService,
    ) {}

    onModuleInit(): void {
        this.registry.register(GATEWAY_TOKENS.STORE_SELECTION, 'StoreSelectionGateway', this);
    }

    async enabledLanguageIds(tenantId: number): Promise<number[]> {
        return this.context.runForTenant(tenantId, async () => {
            const rows = await this.languages.find({ order: { languageId: 'ASC' } });
            return rows.map((row) => Number(row.languageId));
        });
    }

    async enabledCurrencyIds(tenantId: number): Promise<number[]> {
        return this.context.runForTenant(tenantId, async () => {
            const rows = await this.currencies.find({ order: { currencyId: 'ASC' } });
            return rows.map((row) => Number(row.currencyId));
        });
    }
}