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

it("withholds packages if all weighted improvements are zero", () => {
  expect(
    equivalent(
      ["a", "b"].map((key) => ({ key, status: "FEASIBLE", score: 0, frontier: true })),
      3,
    ).set,
  ).toEqual([]);
});
