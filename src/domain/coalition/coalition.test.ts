import { it, expect } from "vitest";
import { required, units, declaration } from "./model";
it("rounds BOM requirements up once with bounded exact quantities", () => {
  expect(required(150, 2, 9000)).toBe(334);
  for (const n of [75.5, 0, Infinity, Number.MAX_SAFE_INTEGER])
    expect(units.safeParse(n).success).toBe(false);
  expect(declaration.parse({}).parallel).toBeNull();
  expect(() => required(1000000, 4, 5000)).toThrow();
});

import { localDay, propose } from "./decompose";
import { buyer } from "../matching/contracts";
const demand = buyer.parse({
  product: "boxes",
  unit: "boxes",
  quantity: 150,
  destination: "Ahmedabad",
  arriveBy: "2026-12-29",
  currency: "INR",
  totalCeilingMinor: 4500000,
  ceilingOperator: "LTE",
});
const proposal = (config: unknown = {}) =>
  propose({ revision: 2, constraints: [] }, demand, config, "2026-12-17");
it("makes assembly explicit and preserves the confirmed order", () => {
  const g = proposal({ assembly: true, steps: ["Inspect", "Package"] });
  expect(g.tasks.map((t) => t.id)).toEqual(["lid", "base", "assembly", "inspect", "package"]);
  expect(g.deadline).toBe(12);
  expect(g.coordination).toBeNull();
  expect(localDay("2026-12-16T19:00:00Z", "Asia/Kolkata")).toBe("2026-12-17");
  expect(() => proposal({ budget: 8000000 })).toThrow();
});
