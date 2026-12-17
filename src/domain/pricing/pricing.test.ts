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
