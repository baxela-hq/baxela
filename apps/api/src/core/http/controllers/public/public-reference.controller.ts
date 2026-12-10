// Core public reference reads — paths/names byte-identical
// (api.core.public.*, Modules/Core/routes/api/public.php). Mapper field sets
// mirror the Laravel Public resources exactly (verified against the running
// oracle in Phase G):
//   countries  -> Public\Country\CountryResource       {id, code, name}
//   currencies -> Public\Currency\ActiveCurrencyResource {code..exchange_rate}
//   currency   -> Public\Currency\CurrencyResource       {code..decimal_places}
//   languages  -> Public\Language\ActiveLanguageResource {code..is_default}
//   regions    -> ListRegionController                   {code, name}, country_code required
// @Api* decorators feed the OpenAPI export (packages/contracts / parity:openapi-diff).
import { Controller, Get, NotFoundException, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiQuery, ApiTags, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { BaseController } from '../../base.controller';
import { RouteName } from '../../../tenancy/route-name.decorator';
import { ValidationException } from '../../../errors/validation.exception';
import {
    ListCountriesAction,
    ListCurrenciesAction,
    ListLanguagesAction,
    ListRegionsAction,
    ShowDefaultCurrencyAction,
} from './reference.actions';

@ApiTags('Core (public)')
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
    @ApiOkResponse({ schema: { type: 'object' } })
    async listCountries() {
        const rows = await this.countries.handle();
        // id stays a TypeORM bigint string; the harness 'ids' normalizer
        // canonicalizes it against Laravel's numeric id (stable identity).
        return this.respondCollection(rows.map((c) => ({ id: c.id, code: c.code, name: c.name })));
    }

    @Get('currencies')
    @RouteName('api.core.public.currencies.list')
    @ApiOkResponse({ schema: { type: 'object' } })
    async listCurrencies() {
        const rows = await this.currencies.handle();
        return this.respondCollection(
            rows.map((c) => ({
                code: c.code,
                name: c.name,
                native_name: c.nativeName,
                symbol: c.symbol,
                is_default: c.isDefault,
                is_symbol_right: c.isSymbolRight,
                decimal_places: c.decimalPlaces,
                exchange_rate: c.exchangeRate,
            })),
        );
    }

    @Get('currency')
    @RouteName('api.core.public.currencies.default')
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiNotFoundResponse()
    async showDefaultCurrency() {
        const currency = await this.defaultCurrency.handle();
        if (!currency) throw new NotFoundException();
        return this.respondSingle({
            code: currency.code,
            name: currency.name,
            native_name: currency.nativeName,
            symbol: currency.symbol,
            is_default: currency.isDefault,
            is_symbol_right: currency.isSymbolRight,
            decimal_places: currency.decimalPlaces,
        });
    }

    @Get('languages')
    @RouteName('api.core.public.languages.list')
    @ApiOkResponse({ schema: { type: 'object' } })
    async listLanguages() {
        const rows = await this.languages.handle();
        return this.respondCollection(
            rows.map((l) => ({
                code: l.code,
                name: l.name,
                native_name: l.nativeName,
                is_rtl: l.isRtl,
                is_default: l.isDefault,
            })),
        );
    }

    @Get('regions')
    @RouteName('api.core.public.regions.list')
    @ApiQuery({ name: 'country_code', required: true, type: String })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async listRegions(@Query('country_code') countryCode?: string) {
        // Laravel validates country_code required|string|size:2 and renders
        // its http.422 envelope. Reproduce the same messages (the filter maps
        // meta to [] exactly like Laravel's empty PHP array).
        if (countryCode === undefined || countryCode === '') {
            throw new ValidationException({ country_code: ['The country code field is required.'] });
        }
        if (countryCode.length !== 2) {
            throw new ValidationException({ country_code: ['The country code field must be 2 characters.'] });
        }
        const rows = await this.regionsAction.handle(countryCode);
        return this.respondCollection(rows.map((r) => ({ code: r.code, name: r.name })));
    }
}
