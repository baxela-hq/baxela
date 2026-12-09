// F-owned Core endpoints (ownership table MASTER §4.1): reference-data
// public reads. Route paths/names byte-identical to Laravel
// (Modules/Core/routes/api/public.php). Actions mirror the Laravel
// actions' ordering; mappers mirror the Resources' field sets.
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Country } from '../../../reference/country.entity';
import { Currency } from '../../../reference/currency.entity';
import { Language } from '../../../reference/language.entity';
import { Region } from '../../../reference/region.entity';

@Injectable()
export class ListCountriesAction {
    constructor(@InjectRepository(Country) private readonly countries: Repository<Country>) {}

    async handle(): Promise<Country[]> {
        return this.countries.find({ order: { name: 'ASC' } });
    }
}

@Injectable()
export class ListCurrenciesAction {
    constructor(@InjectRepository(Currency) private readonly currencies: Repository<Currency>) {}

    async handle(): Promise<Currency[]> {
        // Laravel's CoreGateway::getActiveCurrencies orders by is_default
        // DESC (Public ActiveCurrencyResource shape). Match the order so a
        // list replay is not a false diff.
        return this.currencies.find({
            where: { isActive: true },
            order: { isDefault: 'DESC', name: 'ASC' },
        });
    }
}

@Injectable()
export class ShowDefaultCurrencyAction {
    constructor(@InjectRepository(Currency) private readonly currencies: Repository<Currency>) {}

    async handle(): Promise<Currency | null> {
        return this.currencies.findOne({ where: { isDefault: true } });
    }
}

@Injectable()
export class ListLanguagesAction {
    constructor(@InjectRepository(Language) private readonly languages: Repository<Language>) {}

    async handle(): Promise<Language[]> {
        return this.languages.find({ where: { isActive: true }, order: { position: 'ASC' } });
    }
}

@Injectable()
export class ListRegionsAction {
    constructor(@InjectRepository(Region) private readonly regions: Repository<Region>) {}

    async handle(countryCode: string): Promise<Region[]> {
        // Laravel's ListRegionController uppercases and filters by the
        // required country_code; the resource emits only {code, name}.
        return this.regions.find({ where: { countryCode: countryCode.toUpperCase() }, order: { name: 'ASC' } });
    }
}
