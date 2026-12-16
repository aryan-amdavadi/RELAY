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
