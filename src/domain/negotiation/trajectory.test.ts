import { expect, it } from "vitest";
import { trajectory, advise } from "./trajectory";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
import { fallback } from "./fallback";
it("supports no counteroffer and walking away without a mutation", () => {
  const x = normalize(example());
  const decide = (v: object) => {
    const p = policy.parse(v);
    return advise(x, p, fallback(x, p, []), trajectory(x, p, []), 0, false);
  };
  expect(decide({})).toMatch(/No counteroffer/);
  expect(decide({ maximum: 1, allow: ["unit"], request: { unit: 28000 } })).toMatch(/Walk away/);
});
