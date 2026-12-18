import { expect, it } from "vitest";
import { rank } from "./rank";
import { balanced } from "./contracts";
it("prefers the frontier and excludes unavailable axes and infeasible bargains", () => {
  const points = [
    [10, 5],
    [8, 7],
    [12, 8],
    [1, 1],
  ].map(([cost, delivery], i) => ({
    key: String(i),
    status: i === 3 ? ("INFEASIBLE" as const) : ("FEASIBLE" as const),
    dimensions: { ...balanced, cost, delivery, cash: i ? 1 : null },
  }));
  const rows = rank(points, balanced);
  expect(rows.map((r) => r.key)).toEqual(["1", "0", "2", "3"]);
  expect(rows[2].dominatedBy).toBe("0");
  expect(rows[3].score).toBeNull();
  expect(rows[0].gains.some((g) => g.axis === "cash")).toBe(false);
  expect(rank(points, { ...balanced, delivery: 100 })[0].key).toBe("0");
});
