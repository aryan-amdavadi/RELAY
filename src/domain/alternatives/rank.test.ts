import { expect, it } from "vitest";
import { rank } from "./rank";
import { balanced } from "./contracts";
it("preserves ties, excludes cheaper unknowns and computes the frontier", () => {
  const rows = ["b", "a", "c", "d"].map((key, i) => ({
    key,
    status: i === 3 ? ("CONDITIONAL" as const) : ("FEASIBLE" as const),
    dimensions: { ...balanced, cost: [2, 2, 3, 0][i] },
  }));
  const r = rank(rows, balanced);
  expect(r.map((g) => g.key)).toEqual(["a", "b", "c", "d"]);
  expect(r[2].dominatedBy).toBe("a");
  expect(r[3].score).toBeNull();
});
