import { it, expect } from "vitest";
import { eligible, policy, purposeAllowed } from "./planning";
import { inputs } from "../../../tests/fixtures/matching";
const { b, c } = inputs({});
it("requires active participation, scope and a legitimate clarification", () => {
  const accepts = (p: unknown) => eligible(policy.parse(p), b, "Packaging", c.asOf);
  expect(accepts({})).toBe(false);
  expect(accepts({ enabled: true, regions: ["Ahmedabad"] })).toBe(true);
  expect(accepts({ enabled: true, pause: "2026-12-16" })).toBe(false);
  expect(accepts({ enabled: true, max: 120, unit: b.unit })).toBe(false);
  expect(purposeAllowed("REQUEST_FOR_QUOTATION", "CONFLICT", 2)).toBe(false);
  expect(purposeAllowed("CAPABILITY_CLARIFICATION", "CONFLICT", 0)).toBe(false);
});
