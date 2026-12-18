import { expect, it } from "vitest";
import { equivalent } from "./meso";
it("requires pairwise tolerance, distinct keys and feasibility", () => {
  const rows = [91, 88, 85].map((score) => ({
    score,
    key: String(score),
    status: "FEASIBLE" as const,
    frontier: true,
  }));
  expect(equivalent(rows, 3).set).toEqual(["91", "88"]);
  expect(equivalent([rows[0], rows[0], { ...rows[1], status: "APPROVAL" }], 5).set).toEqual([]);
});
