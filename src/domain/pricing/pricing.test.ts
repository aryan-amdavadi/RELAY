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
