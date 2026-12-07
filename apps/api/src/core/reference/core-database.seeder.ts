// Port of CoreDatabaseSeeder — reference data from the shared JSON
// datasets (converted verbatim from Modules/Core/database/data/*.php via
// `php -r 'echo json_encode(require ...);'`). insertOrIgnore semantics:
// idempotent, preserves admin edits on re-run.
import { DataSource } from 'typeorm';
import countries from './data/countries.json';
import currencies from './data/currencies.json';
import languages from './data/languages.json';
import regions from './data/regions.json';

interface LanguageRow {
    name: string;
    native_name: string | null;
    locale: string;
    code2: string;
    code3: string;
    is_rtl: boolean;
}

interface CurrencyRow {
    name: string;
    native_name: string | null;
    code: string;
    symbol: string | null;
    is_symbol_right: boolean;
    decimal_place: number;
}

interface CountryRow {
    name: string;
    native_name: string | null;
    code: string;
    code3: string;
    phone_code: string | null;
    emoji: string | null;
}

interface RegionRow {
    country_code: string;
    code: string;
    name: string;
}

// The curated map is the ONLY place deciding what ships active (demo set).
const ACTIVE_LANGUAGES: Record<string, Partial<{ is_default: boolean; is_active: boolean; position: number }>> = {
    en: { is_default: true, is_active: true, position: 1 },
    fa: { is_active: true, position: 2 },
    de: { is_active: true, position: 3 },
    fr: { is_active: true, position: 4 },
    es: { is_active: true, position: 5 },
    ar: { is_active: true, position: 6 },
};

const ACTIVE_CURRENCIES: Record<string, Partial<{ is_default: boolean; is_active: boolean; exchange_rate: string }>> = {
    USD: { is_default: true, is_active: true },
    EUR: { is_active: true, exchange_rate: '0.92000000' },
    IRR: { is_active: true, exchange_rate: '600000.00000000' },
};

export class CoreDatabaseSeeder {
    constructor(private readonly dataSource: DataSource) {}

    async run(): Promise<void> {
        await this.seedLanguages();
        await this.seedCurrencies();
        await this.seedCountries();
        await this.seedRegions();
    }

    private async seedLanguages(): Promise<void> {
        for (const row of languages as LanguageRow[]) {
            await this.dataSource.query(
                `INSERT INTO core_languages (name, native_name, locale, code, code3, is_rtl, is_default, is_active, position, created_at, updated_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),now())
                 ON CONFLICT (locale) DO NOTHING`,
                [
                    row.name,
                    row.native_name,
                    row.locale,
                    row.code2,
                    row.code3,
                    row.is_rtl,
                    ACTIVE_LANGUAGES[row.code2]?.is_default ?? false,
                    ACTIVE_LANGUAGES[row.code2]?.is_active ?? false,
                    ACTIVE_LANGUAGES[row.code2]?.position ?? 99,
                ],
            );
        }
    }

    private async seedCurrencies(): Promise<void> {
        for (const row of currencies as CurrencyRow[]) {
            await this.dataSource.query(
                `INSERT INTO core_currencies (code, name, native_name, decimal_places, symbol, is_symbol_right, is_default, exchange_rate, is_active, created_at, updated_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),now())
                 ON CONFLICT (code) DO NOTHING`,
                [
                    row.code,
                    row.name,
                    row.native_name,
                    row.decimal_place,
                    row.symbol,
                    row.is_symbol_right,
                    ACTIVE_CURRENCIES[row.code]?.is_default ?? false,
                    ACTIVE_CURRENCIES[row.code]?.exchange_rate ?? '1.00000000',
                    ACTIVE_CURRENCIES[row.code]?.is_active ?? false,
                ],
            );
        }
    }

    private async seedCountries(): Promise<void> {
        for (const row of countries as CountryRow[]) {
            await this.dataSource.query(
                `INSERT INTO core_countries (code, code3, name, native_name, emoji, phone_code, created_at, updated_at)
                 VALUES ($1,$2,$3,$4,$5,$6,now(),now())
                 ON CONFLICT (code) DO NOTHING`,
                [row.code, row.code3, row.name, row.native_name, row.emoji, row.phone_code],
            );
        }
    }

    private async seedRegions(): Promise<void> {
        for (const row of regions as RegionRow[]) {
            await this.dataSource.query(
                `INSERT INTO core_regions (country_code, code, name, created_at, updated_at)
                 VALUES ($1,$2,$3,now(),now())
                 ON CONFLICT (code) DO NOTHING`,
                [row.country_code, row.code, row.name],
            );
        }
    }
}
