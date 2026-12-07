// Core public reference reads — paths/names byte-identical
// (api.core.public.*, Modules/Core/routes/api/public.php). Mapper shapes
// mirror the public Resources (id/code/code3/name/native_name/emoji; the
// public country resource hides phone_code).
import { Controller, Get, NotFoundException } from '@nestjs/common';
import { BaseController } from '../../base.controller';
import { RouteName } from '../../../tenancy/route-name.decorator';
import {
    ListCountriesAction,
    ListCurrenciesAction,
    ListLanguagesAction,
    ListRegionsAction,
    ShowDefaultCurrencyAction,
} from './reference.actions';

@Controller('core/public')
export class PublicReferenceController extends BaseController {
    constructor(
        private readonly countries: ListCountriesAction,
        private readonly currencies: ListCurrenciesAction,
        private readonly defaultCurrency: ShowDefaultCurrencyAction,
        private readonly languages: ListLanguagesAction,
        private readonly regionsAction: ListRegionsAction,
    ) {
        super();
    }

    @Get('countries')
    @RouteName('api.core.public.countries.list')
    async listCountries() {
        const rows = await this.countries.handle();
        return this.respondCollection(
            rows.map((c) => ({ id: c.id, code: c.code, code3: c.code3, name: c.name, native_name: c.nativeName, emoji: c.emoji })),
        );
    }

    @Get('currencies')
    @RouteName('api.core.public.currencies.list')
    async listCurrencies() {
        const rows = await this.currencies.handle();
        return this.respondCollection(
            rows.map((c) => ({ id: c.id, code: c.code, name: c.name, symbol: c.symbol, is_symbol_right: c.isSymbolRight })),
        );
    }

    @Get('currency')
    @RouteName('api.core.public.currencies.default')
    async showDefaultCurrency() {
        const currency = await this.defaultCurrency.handle();
        if (!currency) throw new NotFoundException();
        return this.respondSingle({
            id: currency.id,
            code: currency.code,
            name: currency.name,
            symbol: currency.symbol,
            is_symbol_right: currency.isSymbolRight,
        });
    }

    @Get('languages')
    @RouteName('api.core.public.languages.list')
    async listLanguages() {
        const rows = await this.languages.handle();
        return this.respondCollection(
            rows.map((l) => ({ id: l.id, locale: l.locale, name: l.name, native_name: l.nativeName, is_rtl: l.isRtl })),
        );
    }

    @Get('regions')
    @RouteName('api.core.public.regions.list')
    async listRegions() {
        const rows = await this.regionsAction.handle();
        return this.respondCollection(rows.map((r) => ({ id: r.id, country_code: r.countryCode, code: r.code, name: r.name })));
    }
}
