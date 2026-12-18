import { expect, it } from "vitest";
import { negotiate } from "./negotiate";
import { example } from "../pricing/example";
it("preserves stable explanations and withholds cancelled or over-budget work", () => {
  const s = { input: example(), others: [], entries: [], stamp: "synthetic" };
  const p = { allow: ["unit", "shift"], request: { unit: 28000, shift: 1 }, concessions: 1 };
  const run = () => negotiate(s, p, JSON.stringify);
  expect(run()).toEqual(run());
  expect(run().scope.feasible).toBe(1);
  expect(negotiate(s, p, JSON.stringify, () => true).rows).toEqual([]);
  expect(negotiate(s, { ...p, simulations: 0 }, JSON.stringify).scope.termination).toBe("EXHAUSTED");
  expect(run().provenance.availability).toMatch(/No capacity/);
});
