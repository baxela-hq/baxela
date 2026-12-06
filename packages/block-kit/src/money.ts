// The money contract (plan §3.7, F53/F63/F67/F80/F81), implemented
// exactly as specified: one verdict function, fixed check order
// (amount form → decimal places → size), one reporter per reason-kind,
// integer/BigInt arithmetic only.

export interface MoneySettings {
  code: string;
  symbol: string;
  isSymbolRight: boolean;
  decimalPlaces: number;
}

export type MoneyContext =
  | { kind: "convert"; base: MoneySettings; display: MoneySettings; rate: string }
  | { kind: "base"; base: MoneySettings; display: MoneySettings };

export interface MoneyRateEvent {
  reason: "missing" | "malformed" | "zero" | "precision";
  base: string;
  display: string;
}

export interface MoneyOverflowEvent {
  reason: "overflow";
  base: string;
  display: string;
}

export type DisplayAmount =
  | { ok: true; minorUnits: number }
  | { ok: false; reason: "amount_malformed" | "precision" | "overflow" };

export interface Money {
  baseCurrency: string;
  displayCurrency: string;
  formatMoney: (amount: string | null) => string | null;
}

/** The largest amount the money function handles, in minor units. */
export const MAX_MONEY_MINOR = 2 ** 51 - 1;

const MAX_DECIMAL_PLACES = 8;

/** Any other shape is not a usable rate (absent, null, exponent, sign…). */
function classifyRate(rate: string | null | undefined): {
  usable: boolean;
  reason?: "missing" | "malformed" | "zero";
} {
  if (rate === null || rate === undefined) return { usable: false, reason: "missing" };
  if (typeof rate !== "string" || !/^\d+(\.\d{1,8})?$/.test(rate)) {
    return { usable: false, reason: "malformed" };
  }
  if (/^0+(\.0+)?$/.test(rate)) return { usable: false, reason: "zero" };
  return { usable: true };
}

function precisionIsSupported(places: number): boolean {
  return Number.isInteger(places) && places >= 0 && places <= MAX_DECIMAL_PLACES;
}

/**
 * Builds the money context from one pair of settings and one rate.
 * The rate is examined exactly once, here (§3.7 F81); an unusable
 * rate (or unsupported display precision) yields the `base` kind
 * with display === base handling left to the caller-contract: per
 * §3.7, in the base kind display is the same object as base. Callers
 * that pass distinct display settings with a usable rate get the
 * `convert` kind; with no usable rate, display falls back to base.
 */
export function resolveMoneyContext(
  base: MoneySettings,
  display: MoneySettings,
  rate: string | null | undefined,
  report?: (event: MoneyRateEvent) => void,
): MoneyContext {
  const classification = classifyRate(rate);
  const precisionBad = !precisionIsSupported(display.decimalPlaces);

  if (!classification.usable) {
    report?.({ reason: classification.reason as "missing" | "malformed" | "zero", base: base.code, display: display.code });
    return { kind: "base", base, display: base };
  }
  if (precisionBad) {
    report?.({ reason: "precision", base: base.code, display: display.code });
    // Keep the passed display settings: toDisplayAmount still verdicts
    // `precision` from context.display.decimalPlaces (§3.7 Y15), so
    // formatMoney returns null for every amount.
    return { kind: "base", base, display };
  }
  return { kind: "convert", base, display, rate: rate as string };
}

/** Minor units at two decimals parsed from digits; null when malformed. */
function parseAmount(amount: string | null): bigint | null {
  if (typeof amount !== "string") return null;
  const match = /^(\d+)\.(\d{1,2})$/.exec(amount);
  if (!match) return null;
  const major = BigInt(match[1]);
  const minor = BigInt(match[2].padEnd(2, "0"));
  return major * 100n + minor;
}

/** Rate as an 8-digit integer (rate is pre-validated by classifyRate). */
function rateMinorOf(rate: string): bigint {
  const [majorRaw, minorRaw = ""] = rate.split(".");
  return BigInt(majorRaw) * 100000000n + BigInt(minorRaw.padEnd(8, "0") || "0");
}

/**
 * Conversion in exact integers with one half-up rounding on the final
 * display minor unit. In the `base` kind this only moves the amount
 * from two decimals to the base currency's decimal places (rounding
 * half-up when that currency has fewer than two).
 */
function toMinor(baseMinor: bigint, context: MoneyContext): bigint {
  const places = context.display.decimalPlaces;
  if (context.kind === "convert") {
    const rateMinor = rateMinorOf(context.rate);
    const numerator = baseMinor * rateMinor * 10n ** BigInt(places);
    const denominator = 10n ** 10n;
    let quotient = numerator / denominator;
    const remainder = numerator % denominator;
    if (remainder * 2n >= denominator) quotient += 1n;
    return quotient;
  }
  // base kind: rescale 10^2 → 10^places with one half-up rounding.
  if (places >= 2) {
    return baseMinor * 10n ** BigInt(places - 2);
  }
  const divisor = 10n ** BigInt(2 - places);
  let quotient = baseMinor / divisor;
  const remainder = baseMinor % divisor;
  if (remainder * 2n >= divisor) quotient += 1n;
  return quotient;
}

/**
 * The only function that decides why an amount cannot be shown.
 * Fixed order: amount form, then decimal places, then size.
 */
export function toDisplayAmount(
  context: MoneyContext,
  amount: string | null,
): DisplayAmount {
  const baseMinor = parseAmount(amount);
  if (baseMinor === null) {
    return { ok: false, reason: "amount_malformed" };
  }
  const places = context.display.decimalPlaces;
  if (!precisionIsSupported(places)) {
    return { ok: false, reason: "precision" };
  }
  const displayMinor = toMinor(baseMinor, context);
  if (displayMinor > BigInt(MAX_MONEY_MINOR)) {
    return { ok: false, reason: "overflow" };
  }
  return { ok: true, minorUnits: Number(displayMinor) };
}

/** The minor units, or null. For callers that need only the number. */
export function toDisplayMinor(context: MoneyContext, amount: string | null): number | null {
  const result = toDisplayAmount(context, amount);
  return result.ok ? result.minorUnits : null;
}

/**
 * The only way a host builds the money values of a BlockContext.
 * Reports `overflow`, at most once per context, and only when
 * toDisplayAmount says so (§3.7 F81).
 */
export function createMoney(
  context: MoneyContext,
  format: (minorUnits: number, currency: MoneySettings) => string,
  report?: (event: MoneyOverflowEvent) => void,
): Money {
  let overflowReported = false;
  return {
    baseCurrency: context.base.code,
    displayCurrency: context.display.code,
    formatMoney: (amount) => {
      const result = toDisplayAmount(context, amount);
      if (!result.ok) {
        if (result.reason === "overflow" && !overflowReported) {
          overflowReported = true;
          report?.({ reason: "overflow", base: context.base.code, display: context.display.code });
        }
        return null;
      }
      return format(result.minorUnits, context.display);
    },
  };
}
