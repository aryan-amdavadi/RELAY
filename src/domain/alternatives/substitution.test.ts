import { expect, it } from "vitest";
import { compatibility, proposal } from "./substitution";
import { verdict } from "./constraints";
it("requires exact direction, process, applicable evidence and explicit approval", () => {
  const v = proposal.parse({
    schema: 1,
    kind: "material",
    from: "board",
    to: "board B",
    process: "fold",
    attributes: { quality: true, certification: true, material: true },
    extra: 0,
    approval: false,
    validThrough: "2027-01-01",
  });
  const check = (x: typeof v, from = "board", verified = true) =>
    verdict(compatibility(x, from, "fold", "2026-12-01", verified));
  expect(check(v)).toBe("FEASIBLE");
  expect(check(v, v.to)).toBe("REJECTED");
  expect(check(v, "board", false)).toBe("CONDITIONAL");
  expect(check({ ...v, approval: true })).toBe("APPROVAL");
});
