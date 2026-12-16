import { it, expect } from "vitest";
import { check, decide, request, buyer, option, clock, checkSchema } from "./contracts";
const pass = check("quantity", "150", "150", "PASS", "within");
it("rejects invalid boundaries and never passes empty or soft-only input", () => {
  expect(request.safeParse({ action: "start", limit: -1 }).success).toBe(false);
  expect(buyer.safeParse({}).success).toBe(false);
  expect(clock.safeParse({ asOf: "bad", timeZone: "?" }).success).toBe(false);
  expect(checkSchema.parse(pass)).toEqual(pass);
  expect(decide([])).toBe("NEEDS_CONFIRMATION");
  expect(decide([{ ...pass, mandatory: false }])).toBe("NEEDS_CONFIRMATION");
  expect(decide([pass, { ...pass, mandatory: false, verdict: "FAIL" }])).toBe("COMPATIBLE");
  expect(decide([pass, { ...pass, verdict: "UNKNOWN" }])).toBe("NEEDS_CONFIRMATION");
  expect(
    decide([
      { ...pass, verdict: "FAIL" },
      { ...pass, verdict: "UNKNOWN" },
    ]),
  ).toBe("CONFLICT");
  expect(option.safeParse({ product: "box", finalOrderTotalMinor: 1.5 }).success).toBe(false);
});
import { quantity, dimensions, material } from "./specifications";
const b = buyer.parse({
  product: "boxes",
  quantity: 150,
  unit: "pieces",
  material: "paper",
  destination: "Ahmedabad",
  currency: "INR",
  totalCeilingMinor: 4500000,
  ceilingOperator: "LTE",
  arriveBy: "2026-12-28",
});
const o = option.parse({
  product: b.product,
  unit: b.unit,
  minimum: 100,
  maximum: 150,
  packMultiple: 1,
  materialSupport: "YES",
});
it("uses scoped bounds, documented conversions and exact multiples", () => {
  expect(quantity(b, o).verdict).toBe("PASS");
  expect(quantity(b, { ...o, minimum: 150, minOperator: "GT" }).verdict).toBe("FAIL");
  expect(quantity(b, { ...o, packMultiple: 40 }).verdict).toBe("FAIL");
  expect(quantity(b, { ...o, maximum: null }).verdict).toBe("UNKNOWN");
  expect(quantity({ ...b, quantity: 5, unit: "packs", packSize: 30 }, o).verdict).toBe("PASS");
  expect(quantity(b, { ...o, unit: "carton" }).verdict).toBe("UNKNOWN");
  expect(material(b, { ...o, materialSupport: "NO" }).verdict).toBe("FAIL");
});
it("distinguishes buyer choice from range coverage", () => {
  const range = { ...b, quantity: 90, maximum: 130 };
  expect(quantity(range, o).verdict).toBe("UNKNOWN");
  expect(quantity({ ...range, range: "ANY" }, o).verdict).toBe("PASS");
  expect(quantity({ ...range, range: "ALL" }, o).verdict).toBe("FAIL");
});
it("compares ordered dimensions without substitution or rotation", () => {
  const ask = { ...b, dimensions: { values: [10, 20], unit: "cm" } };
  const size = (values: number[], unit = "mm") =>
    dimensions(ask, { ...o, dimensions: { values, unit } }).verdict;
  expect(size([100, 200])).toBe("PASS");
  expect(size([200, 100])).toBe("FAIL");
  expect(size([10, 20], "GSM")).toBe("UNKNOWN");
});
import { product, personalization, dependency, extra } from "./process";
it("keeps scope, subcontracting, exclusions and ambiguity distinct", () => {
  const ask = { ...b, personalization: "individual names" };
  const offer = {
    ...o,
    personalizationSupport: "YES",
    personalizationScope: b.product,
    execution: "IN_HOUSE",
  } as const;
  expect(personalization(ask, offer).verdict).toBe("PASS");
  expect(personalization(ask, { ...offer, personalizationScope: "textile" }).verdict).toBe("UNKNOWN");
  expect(personalization(ask, { ...offer, execution: "OUTSOURCED" }).verdict).toBe("UNKNOWN");
  expect(
    personalization({ ...ask, inHouseRequired: true }, { ...offer, execution: "OUTSOURCED" }).verdict,
  ).toBe("FAIL");
  expect(personalization(ask, { ...offer, excluded: ["individual names"] }).verdict).toBe("FAIL");
  expect(personalization(ask, { ...offer, personalizationSupport: "DISPUTED" }).verdict).toBe("UNKNOWN");
  expect(product(b, { ...o, product: "other" }).verdict).toBe("UNKNOWN");
  expect(
    extra(
      { ...b, extra: [{ field: "printing", value: "logo", excluded: true, preference: false }] },
      { ...o, supported: ["logo"] },
    )[0].verdict,
  ).toBe("UNKNOWN");
});
it("requires bounded explicit workflow paths", () => {
  const node = (id: string, ...requires: string[]) => ({ id, requires, support: "YES" as const });
  const flow = [node("print", "cut"), node("cut")];
  expect(dependency("print", { ...o, workflow: flow }).verdict).toBe("PASS");
  expect(dependency("print", { ...o, workflow: flow }, 1).condition).toContain("truncated");
  expect(dependency("print", { ...o, workflow: [flow[0], node("cut", "print")] }).condition).toContain(
    "cycle",
  );
  expect(dependency("print", { ...o, workflow: [flow[0], { ...flow[1], support: "NO" }] }).verdict).toBe(
    "FAIL",
  );
  expect(dependency("print", o).verdict).toBe("UNKNOWN");
});
import { region, capacity, delivery, workingEnd, remaining } from "./logistics";
const time = { asOf: "2026-12-16T10:00:00+05:30", timeZone: "Asia/Kolkata" };
it("covers every destination and distinguishes floor from firm capacity", () => {
  expect(region({ ...b, additional: ["Surat"] }, { ...o, destinationServed: "YES" }).verdict).toBe(
    "UNKNOWN",
  );
  expect(region(b, { ...o, destinationServed: "NO" }).verdict).toBe("FAIL");
  const constrained = { ...o, capacityCurrent: true, remainingForWindow: remaining(500, 350, 1) };
  expect(capacity(b, constrained).verdict).toBe("FAIL");
  expect(capacity(b, { ...constrained, capacityCurrent: false }).verdict).toBe("UNKNOWN");
  expect(capacity(b, { ...constrained, lowerEstimate: true }).verdict).toBe("UNKNOWN");
});
it("handles closures, instant precision and interval boundaries", () => {
  expect(workingEnd("2026-12-18", 2, [1, 2, 3, 4, 5], ["2026-12-21"])).toBe("2026-12-22");
  expect(workingEnd("2026-12-18", 100, [1], [])).toBeNull();
  const interval = { ...o, earliestArrival: "2026-12-28", latestArrival: "2026-12-29" };
  expect(delivery(b, interval, time).verdict).toBe("UNKNOWN");
  expect(delivery({ ...b, strictDeadline: true }, interval, time).verdict).toBe("FAIL");
  expect(delivery(b, { ...o, latestArrival: "2026-12-28T18:29:59Z" }, time).verdict).toBe("PASS");
  expect(delivery(b, { ...o, earliestArrival: "2026-12-28T18:30:00Z" }, time).verdict).toBe("FAIL");
  expect(delivery({ ...b, arriveBy: "2026-12-28T12:00:00Z" }, interval, time).verdict).toBe("UNKNOWN");
});
import { budget, verification } from "./commercial";
it("respects strict paise ceilings, charges, currencies and mandatory floors", () => {
  const priced = { ...o, priceCurrency: "INR", priceBasisComplete: true, finalOrderTotalMinor: 4500000 };
  expect(budget(b, priced).verdict).toBe("PASS");
  expect(budget({ ...b, ceilingOperator: "LT" }, priced).verdict).toBe("FAIL");
  expect(budget(b, { ...priced, finalOrderTotalMinor: 4500001 }).verdict).toBe("FAIL");
  expect(budget(b, { ...priced, priceBasisComplete: false }).verdict).toBe("UNKNOWN");
  expect(budget(b, { ...priced, priceCurrency: "USD" }).verdict).toBe("UNKNOWN");
  expect(budget(b, { ...priced, priceBasisComplete: false, floor: 4500001 }).verdict).toBe("FAIL");
  expect(budget({ ...b, perUnit: true }, { ...priced, unitPrice: 5000 }).verdict).toBe("PASS");
});
it("expires proof independently at midnight and checks required period", () => {
  const proof = { ...o, verification: "CURRENT_IN_SCOPE", validUntil: "2026-12-17T00:00:00+05:30" };
  expect(verification(b, proof, time).verdict).toBe("PASS");
  expect(verification(b, proof, { ...time, asOf: proof.validUntil }).verdict).toBe("UNKNOWN");
  expect(verification({ ...b, through: proof.validUntil }, proof, time).verdict).toBe("UNKNOWN");
  expect(verification(b, { ...proof, verification: "REVOKED" }, time).verdict).toBe("UNKNOWN");
});
import { questions, explain } from "./explain";
it("groups gaps without asking to undo known exclusions", () => {
  const missing = budget(b, o);
  const excluded = personalization(
    { ...b, personalization: "individual names" },
    { ...o, personalizationScope: b.product, personalizationSupport: "NO" },
  );
  expect(explain(excluded)).toContain("excludes");
  const qs = questions(b, [
    excluded,
    missing,
    { ...missing, id: "budget-two" },
    { ...missing, mandatory: false },
  ]);
  expect(qs).toHaveLength(1);
  expect(qs[0].ids).toEqual(["budget", "budget-two"]);
  expect(qs[0].question).toContain("150 pieces");
  expect(qs[0].question).toContain("tax and delivery");
  expect(questions(b, [{ ...missing, reason: "BUYER_BASIS" }])[0].recipient).toBe("Buyer");
});
it("retains later region and product checks, including separate lines", () => {
  const gaps = ["budget", "delivery", "quantity", "capacity", "region", "product"].map((d) =>
    check(d, d, "Unknown", "UNKNOWN", "OPEN"),
  );
  const rows = questions(b, [...gaps, { ...gaps[5], line: 2, id: "second" }]);
  expect(rows.flatMap((q) => q.ids).sort()).toEqual([...gaps.map((k) => k.id), "second"].sort());
});
