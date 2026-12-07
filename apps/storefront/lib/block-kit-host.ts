import "server-only";

// Storefront host wiring for @baxela/block-kit (plan §9.1–§9.2):
// the binding fetcher onto apiFetch (cache: "no-store", §9.3), the
// money context built with createMoney + one reporter passed to both
// calls (§3.7), and the currency-failure reporter.

import {
  createMoney,
  resolveMoneyContext,
  type Money,
  type MoneyOverflowEvent,
  type MoneyRateEvent,
  type MoneySettings,
} from "@baxela/block-kit";
import { apiFetch } from "@/lib/api/client";
import type { StoreCurrency } from "@/lib/currency";
import type { DisplayCurrencyContext } from "@/lib/display-currency";
import { currencyNumberOptions } from "@/lib/currency";
import type { getFormatter } from "next-intl/server";

type Formatter = Awaited<ReturnType<typeof getFormatter>>;

/**
 * The one reporter for a request (§9.2): passed to resolveMoneyContext
 * and createMoney so rate verdicts and the single overflow report land
 * in the same place. Server log only — amounts are never logged.
 */
export function reportCurrencyFailure(
  event: MoneyRateEvent | MoneyOverflowEvent,
): void {
  console.warn("[storefront money]", {
    reason: event.reason,
    base: event.base,
    display: event.display,
  });
}

export function toMoneySettings(currency: StoreCurrency): MoneySettings {
  return {
    code: currency.code,
    // ApiCurrency.symbol is nullable; the symbol is informational
    // here (formatting goes through Intl with the code).
    symbol: currency.symbol ?? "",
    isSymbolRight: currency.is_symbol_right,
    decimalPlaces: currency.decimal_places,
  };
}

/**
 * Builds the Money values of a BlockContext exactly as §9.2 prescribes:
 * one reporter instance to both calls, and the host formatter always
 * given the currency it formats in (never the request's "price"
 * format, so a figure cannot be mislabelled).
 */
export function createStorefrontMoney(
  currency: DisplayCurrencyContext,
  format: Formatter,
): Money {
  const report = reportCurrencyFailure;
  return createMoney(
    resolveMoneyContext(
      toMoneySettings(currency.base),
      toMoneySettings(currency.currency),
      currency.rate,
      report,
    ),
    (minorUnits, target) =>
      format.number(
        minorUnits / 10 ** target.decimalPlaces,
        currencyNumberOptions({
          code: target.code,
          symbol: target.symbol,
          is_symbol_right: target.isSymbolRight,
          decimal_places: target.decimalPlaces,
        }),
      ),
    report,
  );
}

/**
 * The BindingFetcher for @baxela/block-kit/server resolveBindings:
 * provider paths arrive with the /api/v1 prefix (the canonical
 * endpoint strings); apiFetch owns the base URL, so strip it. Every
 * request passes cache: "no-store" (§9.3) and forwards the resolver's
 * abort signal through apiFetch.
 */
export async function fetchBindingSource(
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
): Promise<unknown> {
  const path = url.startsWith("/api/v1") ? url.slice("/api/v1".length) : url;
  const result = await apiFetch(path, {
    headers: init.headers,
    signal: init.signal,
    cache: "no-store",
  });
  // apiFetch unwraps Laravel envelopes (returns the inner `data`) for
  // non-paginated responses, while paginated ones keep theirs; the
  // binding resolver consumes the whole envelope either way. Re-wrap
  // an unwrapped collection so plain-list endpoints (menus, carousels)
  // meet the same contract as the paginated providers.
  return Array.isArray(result) ? { data: result } : result;
}
