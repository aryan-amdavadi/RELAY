import { expect, it } from "vitest";
import { evaluate } from "./evaluate";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
it("recalculates prices, applies ceilings and protects original quantities", () => {
  const x = normalize(example()),
    p = policy.parse({ allow: ["unit", "quantity"], maximum: 4200000, concessions: 1 });
  expect(evaluate(x, p, { unit: 27000 }).status).toBe("FEASIBLE");
  expect(evaluate(x, p, { unit: 28500 }).status).toBe("INFEASIBLE");
  expect(evaluate(x, p, { quantity: 170, unit: 20000 }, 0, 155).fail).toContain("Capacity exceeded");
  expect(x.terms.quantity).toBe(150);
  expect(evaluate(x, p, { shift: 1 }).status).toBe("INFEASIBLE");
});
