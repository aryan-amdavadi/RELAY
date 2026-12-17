import { expect, it } from "vitest";
import { quote } from "../scout/quote";
import { terms, charge, access, offer } from "./contracts";
const line = { line: "Gift boxes", quantity: 150, unit: "boxes", currency: "INR" };
it("preserves unknown legacy components without backfilling structured declarations", () => {
  const x = quote.parse(line);
  expect(x.shipping).toBeNull();
  expect(x.terms).toBeUndefined();
  expect(terms.parse({ schema: 1 }).remainderIncluded).toBe(false);
  expect(quote.safeParse({ ...line, terms: { schema: 1, approved: true } }).success).toBe(false);
});
it("requires explicit treatment and safe minor units", () => {
  const c = { key: "tax", disposition: "INCLUDED", amount: 0 };
  expect(charge.parse(c).amount).toBe(0);
  for (const amount of [-1, 1.1, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity])
    expect(charge.safeParse({ ...c, amount }).success).toBe(false);
  expect(charge.safeParse({ ...c, disposition: "" }).success).toBe(false);
  expect(offer.safeParse({}).success).toBe(false);
  expect(access({ access: false, visible: false })).toBe("DENY");
});
import { extend, divide, count, display } from "./money";
import { example } from "./example";
it("requires documented pack conversions and safe exact extensions", () => {
  expect(extend(example({}, { basis: "PACK", packSize: 10 })).base).toBe(435000);
  expect(count(example({}, { batchSize: 50 }), "BATCH")).toBe(3);
  expect(count(example({ destinations: ["A", "B"] }), "DESTINATION")).toBe(2);
  for (const x of [
    example({ currency: "XXX" }),
    example({ unitMinor: Number.MAX_SAFE_INTEGER }),
    example({ quoteQuantity: 200 }),
    example({}, { minimum: 151 }),
    example({}, { basis: "PACK", packSize: 11 }),
  ])
    expect(() => extend(x)).toThrow();
  expect(divide(5n, 2n, "HALF_UP")).toBe(3);
  expect(display(250, "JPY")).toBe("JPY 250");
  expect(display(250, "KWD")).toBe("KWD 0.250");
});
it("distinguishes graduated from all-unit bands and rejects missing, stale or overlapping applicability", () => {
  const tiers = [
    { from: 1, to: 100, amount: 20 },
    { from: 101, to: null, amount: 10 },
  ];
  const band = (tierMode: string, values: unknown = tiers) =>
    extend(example({ unitMinor: null }, { tiers: values, tierMode })).base;
  expect(band("ALL")).toBe(1500);
  expect(band("GRADUATED")).toBe(2500);
  expect(() => band("ALL", [tiers[0]])).toThrow();
  expect(() => band("ALL", [tiers[0], { ...tiers[1], from: 100 }])).toThrow();
  expect(() => band("ALL", [tiers[0], { ...tiers[1], until: "2020-01-01T00:00:00Z" }])).toThrow();
});
import { calculate } from "./calculate";
const extra = (key: string, amount: number | null, disposition = "EXTRA", basis = "ORDER") => ({
  key,
  amount,
  disposition,
  basis,
});
const price = (
  extras: unknown[],
  patch: Record<string, unknown> = {},
  t: Record<string, unknown> = {},
) => calculate(example(patch, { ...t, extras }));
it("extends the complete worked order without inflating inclusions", () => {
  const extras = [
    extra("setup", 180000),
    extra("names", 1500, "EXTRA", "PIECE"),
    extra("freight", 160000),
    extra("tax", 300000),
  ];
  expect(price(extras, { unitMinor: 24500 }).lower).toBe(4540000);
  expect(price(extras.reverse(), { unitMinor: 24500 }).lower).toBe(4540000);
  expect(price([extra("tax", 10000, "INCLUDED")]).lower).toBe(4350000);
  expect(price([extra("shipping", 1000)], { statedTotalMinor: 4351001 }).reasons).toContain(
    "TOTAL_MISMATCH",
  );
  expect(price([extra("fee", 1)], {}, {}).effective?.roundedMinor).toBe(29000);
});
it("rounds explicit rates at the stated level only", () => {
  const fee = { ...extra("fee", null), rateBps: 100, taxBase: "PRODUCT", rounding: "HALF_UP" };
  expect(price([fee], { unitMinor: 29001 }).lower).toBe(4393652);
  expect(price([{ ...fee, taxBase: null }]).upper).toBeNull();
  const tiers = [
    { from: 1, to: 1, amount: 50 },
    { from: 2, to: null, amount: 50 },
  ];
  const calc = (taxBase: string) =>
    price([{ ...fee, taxBase }], { unitMinor: null }, { tierMode: "GRADUATED", tiers }).lower;
  expect(calc("LINES")).toBe(7576);
  expect(calc("PRODUCT")).toBe(7575);
  expect(() => price([{ ...fee, rounding: null }], { unitMinor: 29001 })).toThrow();
});
it("separates confirmed discounts, open rebates, cash exposure and advances", () => {
  const r = price([
    extra("discount", 1, "DISCOUNT"),
    extra("deposit", 5000, "ADVANCE"),
    extra("refundable", 1000, "REFUNDABLE"),
    extra("return", 1000, "CASHBACK"),
    extra("late", 100, "PENALTY"),
  ]);
  expect(r.lower).toBe(4349999);
  expect(r.cash).toMatchObject({ advance: 5000, refundable: 1000, balance: 4344999 });
  expect(price([{ ...extra("discount", 300, "DISCOUNT"), condition: "if early" }]).lower).toBeNull();
  expect(price([extra("rebate", null, "DISCOUNT")]).lower).toBeNull();
  expect(() => price([extra("discount", 5000000, "DISCOUNT")])).toThrow();
});
import { bounds } from "./bounds";
it("compares exact paise and established endpoints including strict equality", () => {
  const result = (
    lower: number | null,
    upper: number | null,
    budgetOperator = "LTE",
    budgetMinor: number | null = 100,
  ) => bounds(example({ budgetOperator, budgetMinor }), { lower, upper }).budget;
  expect(result(99, 100)).toBe("PASS");
  expect(result(99, 100, "LT")).toBe("UNKNOWN");
  expect(result(100, null, "LT")).toBe("FAIL");
  expect(result(100, null)).toBe("UNKNOWN");
  expect(result(101, null)).toBe("FAIL");
  expect(result(0, 0, "LTE", 0)).toBe("PASS");
  expect(result(0, 0, "LTE", null)).toBe("UNKNOWN");
  expect(result(null, null)).toBe("UNKNOWN");
  expect(() => result(5, 4)).toThrow();
  expect(
    bounds(example({ budgetRequired: false, budgetMinor: null }), { lower: 12, upper: 12 }).budget,
  ).toBe("NONE");
});
import { analyze } from "./analyze";
it("registers precise unresolved sources without warnings on valid inclusions", () => {
  const tax = extra("tax", null);
  expect(analyze(example({}, { extras: [tax] })).issues[0]).toMatchObject({
    term: "tax",
    source: "quote.terms.extras[0]",
  });
  expect(analyze(example({}, { extras: [tax, tax] })).reasons).toContain("DUPLICATE_CHARGE");
  expect(analyze(example({}, { extras: [extra("tax", 50, "INCLUDED")] })).issues).toHaveLength(0);
  expect(analyze(example({ statedTotalMinor: 4350001 }))).toMatchObject({
    state: "REVIEW",
    budget: "NOT_EVALUATED",
  });
  expect(analyze(example({}, { remainderIncluded: false })).upper).toBeNull();
  expect(
    analyze(example({ requiredExtras: ["names"] }, { extras: [extra("names", 500, "OPTIONAL")] })).upper,
  ).toBeNull();
});
import { assess } from "./assess";
it("uses half-open validity, supplier timezone and every required delivery fact", () => {
  expect(assess(example()).eligible).toBe(true);
  expect(assess(example({ now: "2026-12-20T03:30:00Z" })).state).toBe("INACTIVE");
  expect(
    assess(
      example(
        { expiry: "2026-12-17", now: "2026-12-17T18:30:00Z" },
        { end: null, timezone: "Asia/Kolkata" },
      ),
    ).state,
  ).toBe("INACTIVE");
  for (const change of [
    { region: "UNKNOWN" },
    { arrivalWindow: null },
    { arrivalWindow: ["2026-12-29", "2026-12-30"] },
    { openCondition: true },
    { withdrawn: true },
    { availability: "UNKNOWN" },
    { technical: "FAIL" },
  ])
    expect(assess(example(change)).eligible).toBe(false);
  expect(assess(example({}, { end: null })).reasons).toContain("VALIDITY_UNKNOWN");
  expect(assess(example({ responseEnd: "2026-12-16" })).state).toBe("INACTIVE");
});
import { compare } from "./compare";
it("ranks exact scoped offers including stable ties and hides private records", () => {
  const item = (id: string, patch: Record<string, unknown> = {}) => ({ id, input: example(patch) });
  const list = [
    item("b"),
    item("a"),
    item("other", { scope: "other" }),
    item("foreign", { currency: "USD" }),
    item("hidden", { visible: false }),
    item("cheap", { technical: "FAIL", unitMinor: 5 }),
  ];
  const { results, groups } = compare(list);
  expect(results.size).toBe(5);
  expect(groups.length).toBe(2);
  expect(groups[0].tiers).toEqual([{ total: 4350000, ids: ["a", "b"] }]);
  expect(compare(list.slice(3)).groups).toEqual([]);
  expect(
    compare([
      item("a"),
      {
        id: "b",
        input: example({ selected: ["sleeve"] }, { extras: [extra("sleeve", 1, "OPTIONAL")] }),
      },
    ]).groups,
  ).toHaveLength(2);
});
import { thresholds } from "./threshold";
it("keeps tie and combined strict budget headroom distinct", () => {
  const x = example({ unitMinor: 26000 }, { extras: [extra("freight", null)] });
  expect(thresholds(x, assess(x), 4350000)).toEqual({
    combined: false,
    ceiling: 600000,
    tie: 450000,
    beat: 449999,
  });
  x.terms.extras.push(charge.parse(extra("setup", null)));
  x.budgetOperator = "LT";
  expect(thresholds(x, assess(x), undefined)).toEqual({
    combined: true,
    ceiling: 599999,
    tie: null,
    beat: null,
  });
  x.openCondition = true;
  expect(thresholds(x, assess(x), 4350000)).toBeNull();
});
it("does not rank an offer missing a selected option", () => {
  expect(assess(example({ selected: ["sleeve"] })).eligible).toBe(false);
  expect(
    assess(example({ selected: ["sleeve"] }, { extras: [extra("sleeve", 1, "OPTIONAL")] })).lower,
  ).toBe(4350001);
});
import { changes } from "./changes";
it("explains changes only on a comparable basis without dividing by zero", () => {
  const next = example({ unitMinor: 29001 });
  expect(changes(example(), next).difference).toBe(150);
  expect(changes(example({ unitMinor: 0 }), next).percent).toBeNull();
  expect(changes(example({ scope: "other" }), next).difference).toBeNull();
  expect(changes(example({ currency: "USD" }), next).difference).toBeNull();
});
import { previewPrice } from "./preview";
it("uses identical extension and missing amounts in supplier preview and buyer calculation", () => {
  const draft = quote.parse({
    ...line,
    unitPrice: 26000,
    terms: { schema: 1, remainderIncluded: true, extras: [extra("freight", null)] },
  });
  expect(previewPrice(draft, ["Ahmedabad"], example().now)).toMatchObject({
    lower: 3900000,
    upper: null,
    missing: ["freight"],
  });
  expect(previewPrice({ ...draft, shipping: 200 }, [], example().now)).toEqual({
    review: "DUPLICATE_CHARGE",
  });
  expect(price([extra("due", null, "ADVANCE"), extra("bond", null, "REFUNDABLE")]).cash).toMatchObject({
    balance: null,
    advance: null,
    refundable: null,
  });
  expect(display(-51, "INR")).toBe("−₹0.51");
  expect(price([extra("service", 5, "WAIVED")]).lower).toBe(4350000);
  expect(price([extra("shipping", 10, "EXTRA", "BATCH")], {}, { batchSize: 50 }).lower).toBe(4350030);
});
it("does not promote missing facts, alter totals on permutation, or let mandatory increases reduce the amount", () => {
  for (let n = 0; n < 31; n++) {
    const fees = [extra("paper", n), extra("freight", n + 1), extra("tax", 100, "INCLUDED")];
    const base = price(fees).lower!;
    expect(price([...fees].reverse()).lower).toBe(base);
    expect(price([...fees, extra("handling", n)]).lower).toBeGreaterThanOrEqual(base);
    expect(assess(example({}, { extras: [...fees, extra("handling", null)] })).eligible).toBe(false);
  }
});
it("keeps an unscoped product subtotal out of delivered price and budget", () => {
  const d = assess(example({}, { delivered: false }));
  expect(d).toMatchObject({ eligible: false, state: "REVIEW", lower: null, budget: "NOT_EVALUATED" });
  expect(d.cost?.base).toBe(4350000);
  expect(d.reasons).toContain("DELIVERY_BASIS");
});
