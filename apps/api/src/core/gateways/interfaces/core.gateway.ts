// Port of Core\Contracts\Gateways\Core\CoreGatewayInterface (the subset with
// stable DTO surfaces; language/currency entity collections finalize in F
// when the reference entities port — fields marked TODO there are verified
// by parity specs, not guessed).
export interface LanguageDto {
    id: number;
    code: string;
    name: string;
    is_default?: boolean;
}

export interface CurrencyDto {
    id: number;
    code: string;
    name?: string;
    exchange_rate?: string;
    is_default?: boolean;
}

export interface CoreGateway {
    getDefaultLanguage(): LanguageDto | null;
    getDefaultCurrency(): CurrencyDto | null;
    getCurrencyById(id: number): CurrencyDto | null;
    getActiveCurrencyByCode(code: string): CurrencyDto | null;
    getCurrencyByCode(code: string): CurrencyDto | null;
    getLanguageIdByCode(code: string): number | null;
    getLanguageIdsByCodes(codes: string[]): number[];
    getActiveLanguages(): LanguageDto[];
    getActiveCurrencies(): CurrencyDto[];
    markLanguageDefault(languageId: number): void;
    markCurrencyDefault(currencyId: number): void;
}
