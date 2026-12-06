// Host BlockContext for the builder's canvas and preview (plan
// §9.2, §8.5): money values come from createMoney with the rate "1"
// and one reporter passed to both calls, built once per session.
// Navigation returns the path unchanged; clicks are cancelled by the
// editor's navigation guard (§3.7).

import {
  createMoney,
  resolveMoneyContext,
  type BlockContext,
  type MoneyOverflowEvent,
  type MoneyRateEvent,
  type MoneySettings,
} from "@baxela/block-kit";
import type { BuilderContext } from "../api/endpoints";

// A store without a default currency (§3.7): empty settings, so
// formatMoney returns the plain figure with no currency label invented.
const FALLBACK_SETTINGS: MoneySettings = {
  code: "",
  symbol: "",
  isSymbolRight: false,
  decimalPlaces: 2,
};

export function toMoneySettings(
  currency: BuilderContext["store"]["currency"],
): MoneySettings {
  if (!currency) return FALLBACK_SETTINGS;
  return {
    code: currency.code,
    symbol: currency.symbol,
    isSymbolRight: currency.is_symbol_right,
    decimalPlaces: currency.decimal_places,
  };
}

export interface CanvasContextOptions {
  locale: string;
  dir: "ltr" | "rtl";
  isEditing: boolean;
  storeName: string;
  onMoneyEvent?: (event: MoneyRateEvent | MoneyOverflowEvent) => void;
}

/**
 * Builds the canvas/preview ctx (§9.2). The rate is "1" by rule: the
 * editor formats in the store's base currency (§8.5) and never
 * converts. One reporter instance feeds both createMoney calls.
 */
export function createBuilderBlockContext(
  context: BuilderContext,
  options: CanvasContextOptions,
): BlockContext {
  const base = toMoneySettings(context.store.currency);
  const report = (event: MoneyRateEvent | MoneyOverflowEvent) => {
    options.onMoneyEvent?.(event);
  };
  const money = createMoney(
    resolveMoneyContext(base, base, "1", report),
    (minorUnits, currency) => {
      const locales = options.locale === "fa" ? "fa-IR" : "en-US";
      try {
        return new Intl.NumberFormat(locales, {
          style: "currency",
          currency: currency.code,
          minimumFractionDigits: currency.decimalPlaces,
          maximumFractionDigits: currency.decimalPlaces,
        }).format(minorUnits / 10 ** currency.decimalPlaces);
      } catch {
        // Unknown or empty currency code from the store (§3.7): the plain
        // figure with the configured decimals, no label invented.
        const figure = (minorUnits / 10 ** currency.decimalPlaces).toFixed(
          currency.decimalPlaces,
        );
        return currency.code ? `${figure} ${currency.code}` : figure;
      }
    },
    report,
  );

  return {
    locale: options.locale,
    dir: options.dir,
    isEditing: options.isEditing,
    baseCurrency: money.baseCurrency,
    displayCurrency: money.displayCurrency,
    formatMoney: money.formatMoney,
    storeName: options.storeName,
    href: (path: string) => path,
  };
}
