import { describe, expect, it } from "vitest";
import {
  createMoney,
  resolveMoneyContext,
  toDisplayAmount,
  toDisplayMinor,
  type MoneyContext,
  type MoneyOverflowEvent,
  type MoneyRateEvent,
  type MoneySettings,
} from "./money";

const USD: MoneySettings = { code: "USD", symbol: "$", isSymbolRight: false, decimalPlaces: 2 };
const EUR: MoneySettings = { code: "EUR", symbol: "€", isSymbolRight: false, decimalPlaces: 2 };

function formatMinor(minor: number, currency: MoneySettings): string {
  const places = currency.decimalPlaces;
  const scale = 10 ** places;
  const whole = Math.trunc(minor / scale);
  const frac = String(Math.abs(minor % scale)).padStart(places, "0");
  const text = places === 0 ? String(whole) : `${whole}.${frac}`;
  return currency.isSymbolRight ? `${text}${currency.symbol}` : `${currency.symbol}${text}`;
}

function recorder() {
  const events: Array<MoneyRateEvent | MoneyOverflowEvent> = [];
  return {
    events,
    report: (e: MoneyRateEvent | MoneyOverflowEvent) => {
      events.push(e);
    },
  };
}

function moneyWith(
  context: MoneyContext,
  report?: (e: MoneyOverflowEvent) => void,
) {
  return createMoney(context, formatMinor, report);
}

describe("money context resolution Y1-Y5", () => {
  it("Y1 malformed rate → base kind, one malformed event, minor 1000", () => {
    const r = recorder();
    const ctx = resolveMoneyContext(USD, EUR, "abc", r.report);
    expect(ctx.kind).toBe("base");
    expect(toDisplayMinor(ctx, "10.00")).toBe(1000);
    expect(r.events).toEqual([{ reason: "malformed", base: "USD", display: "EUR" }]);
  });

  it("Y2 absent rate → base, one missing event", () => {
    const r = recorder();
    const ctx = resolveMoneyContext(USD, EUR, undefined, r.report);
    expect(ctx.kind).toBe("base");
    expect(r.events).toEqual([{ reason: "missing", base: "USD", display: "EUR" }]);
  });

  it("Y3 zero rate → base, one zero event", () => {
    const r = recorder();
    const ctx = resolveMoneyContext(USD, EUR, "0.00000000", r.report);
    expect(ctx.kind).toBe("base");
    expect(r.events).toEqual([{ reason: "zero", base: "USD", display: "EUR" }]);
  });

  it("Y4 unusable rate shapes → base for each", () => {
    for (const rate of ["1e1", "-1", " 1.0"] as const) {
      expect(resolveMoneyContext(USD, EUR, rate).kind).toBe("base");
    }
    expect(resolveMoneyContext(USD, EUR, null).kind).toBe("base");
    expect(resolveMoneyContext(USD, EUR, 1 as unknown as string).kind).toBe("base");
  });

  it("Y5 usable rate → convert kind, 10.00 → 900", () => {
    const ctx = resolveMoneyContext(USD, EUR, "0.90000000");
    expect(ctx.kind).toBe("convert");
    expect(toDisplayMinor(ctx, "10.00")).toBe(900);
  });
});

describe("money formatting verdicts Y11, Y14, Y15, Y18-Y21", () => {
  it("Y11 malformed amounts return null and report nothing", () => {
    const r = recorder();
    const ctx = resolveMoneyContext(USD, EUR, "1.00000000", r.report);
    const money = moneyWith(ctx, r.report);
    for (const amount of [null, "abc", "-1.00", "1.005"] as Array<string | null>) {
      expect(money.formatMoney(amount)).toBeNull();
    }
    expect(r.events).toEqual([]);
  });

  it("Y14 overflow amount reports exactly one overflow event", () => {
    const r = recorder();
    const ctx = resolveMoneyContext(USD, EUR, "1.00000000", r.report);
    const money = moneyWith(ctx, r.report);
    expect(money.formatMoney("22517998136852.48")).toBeNull();
    expect(r.events).toEqual([{ reason: "overflow", base: "USD", display: "EUR" }]);
  });

  it("Y15 nine decimal places → precision once at context build, null forever", () => {
    const r = recorder();
    const display: MoneySettings = { ...EUR, decimalPlaces: 9 };
    const ctx = resolveMoneyContext(USD, display, "1.00000000", r.report);
    expect(r.events).toEqual([{ reason: "precision", base: "USD", display: "EUR" }]);

    const money = moneyWith(ctx, r.report);
    expect(money.formatMoney("10.00")).toBeNull();
    expect(money.formatMoney("22517998136852.48")).toBeNull();
    expect(r.events).toHaveLength(1);
    expect(toDisplayAmount(ctx, "10.00")).toEqual({ ok: false, reason: "precision" });
  });

  it("Y18 one reporter across both calls: exactly one overflow event in the sequence", () => {
    const r = recorder();
    const ctx = resolveMoneyContext(USD, EUR, "1.00000000", r.report);
    const money = moneyWith(ctx, r.report);

    expect(money.formatMoney("22517998136852.48")).toBeNull();
    expect(money.formatMoney("99999999.99")).toBe("€99999999.99");
    expect(money.formatMoney("22517998136852.48")).toBeNull();
    expect(money.formatMoney("0.01")).toBe("€0.01");
    expect(money.formatMoney("abc")).toBeNull();
    expect(money.formatMoney(null)).toBeNull();

    expect(r.events).toEqual([{ reason: "overflow", base: "USD", display: "EUR" }]);
  });

  it("Y19 malformed amounts verdict amount_malformed on both currencies, no events", () => {
    const amounts: Array<string | null> = [null, "abc", "-1.00", "1.005", "1", " 1.00", "1e2", ""];
    const r1 = recorder();
    const okCtx = resolveMoneyContext(USD, EUR, "1.00000000", r1.report);
    for (const a of amounts) {
      expect(toDisplayAmount(okCtx, a)).toEqual({ ok: false, reason: "amount_malformed" });
    }
    expect(r1.events).toEqual([]);

    const r2 = recorder();
    const badCtx = resolveMoneyContext(USD, { ...EUR, decimalPlaces: 9 }, "1.00000000", r2.report);
    for (const a of amounts) {
      expect(toDisplayAmount(badCtx, a)).toEqual({ ok: false, reason: "amount_malformed" });
    }
    expect(r2.events).toEqual([{ reason: "precision", base: "USD", display: "EUR" }]);
  });

  it("Y20 base kind: malformed then overflow, each once, in order", () => {
    const r = recorder();
    const ctx = resolveMoneyContext(USD, EUR, "abc", r.report);
    const money = moneyWith(ctx, r.report);

    expect(money.formatMoney("22517998136852.48")).toBeNull();
    expect(money.formatMoney("10.00")).toBe("$10.00");
    expect(money.formatMoney("abc")).toBeNull();

    // In the base kind display IS the base settings (§3.7), so the
    // overflow event's display code is USD.
    expect(r.events).toEqual([
      { reason: "malformed", base: "USD", display: "EUR" },
      { reason: "overflow", base: "USD", display: "USD" },
    ]);
  });

  it("Y21 no reason appears twice across contexts and amounts", () => {
    const contexts: Array<[MoneySettings, string | undefined]> = [
      [EUR, "1.00000000"],
      [EUR, undefined],
      [EUR, "abc"],
      [EUR, "0.00000000"],
      [{ ...EUR, decimalPlaces: 8 }, "1.00000000"],
      [{ ...EUR, decimalPlaces: 9 }, "1.00000000"],
    ];
    const amounts: Array<string | null> = [
      "10.00",
      "22517998136852.48",
      "999999999999999999999999999999.99",
      "abc",
      null,
    ];

    for (const [display, rate] of contexts) {
      const r = recorder();
      const ctx = resolveMoneyContext(USD, display, rate, r.report);
      const money = moneyWith(ctx, r.report);
      for (const amount of amounts) money.formatMoney(amount);

      const reasons = r.events.map((e) => e.reason);
      expect(new Set(reasons).size).toBe(reasons.length);
      for (const event of r.events) {
        if (event.reason === "overflow") {
          expect(display.decimalPlaces).toBeGreaterThanOrEqual(0);
          expect(display.decimalPlaces).toBeLessThanOrEqual(8);
        }
      }
    }
  });
});
