import { expect, it } from "vitest";
import { remaining, declaration, type Plan } from "./planning";
const day = "2026-12-16";
const entry: Plan = {
  ...declaration.parse({
    capability: crypto.randomUUID(),
    from: day,
    to: day,
    unit: "boxes",
    period: "working day",
    quantity: 500,
    kind: "Effective",
  }),
  revision: 1,
  bottleneck: "shared",
  observed: day,
};
const calc = (...entries: Plan[]) => remaining([entry, ...entries], entry.capability, 1, day);
it("subtracts only compatible commitments", () => {
  expect(calc({ ...entry, kind: "Commitment", quantity: 350 })?.remaining).toBe(150);
  expect(calc({ ...entry, kind: "Planning hold", unit: "kg" })).toBeNull();
});
it("refuses to double count shared bottlenecks or stale rates", () => {
  expect(calc({ ...entry, capability: "other" })).toBeNull();
  expect(remaining([entry], entry.capability, 2, day)).toBeNull();
});
