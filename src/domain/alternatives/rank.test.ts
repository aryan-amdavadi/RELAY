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

it("switches the leading trade-off without changing the frontier", () => {
  const rows = [
    { key: "a", status: "FEASIBLE" as const, dimensions: { ...balanced, cost: 1, delivery: 2 } },
    { key: "b", status: "FEASIBLE" as const, dimensions: { ...balanced, cost: 2, delivery: 1 } },
  ];
  for (const k of ["cost", "delivery"]) {
    const r = rank(rows, { ...balanced, [k]: 100 });
    expect(r.every((x) => x.frontier)).toBe(true);
    expect(r[0].key).toBe(k === "cost" ? "a" : "b");
  }
});
