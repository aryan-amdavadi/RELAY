import { expect, it } from "vitest";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
import { barriers, limits } from "./limits";
it("tightens strict ceilings and preserves missing deposit evidence", () => {
  const x = normalize(example({ budgetOperator: "LT" })),
    p = policy.parse({ maximum: 6000000, maxDeposit: 20 });
  expect(limits(x, p).max).toBe(4499999);
  expect(barriers(x, p).missing).toContain("Deposit ceiling");
  expect(barriers(x, policy.parse({ maximum: 1 })).fail).toContain("Total ceiling");
});

it("blocks a missing requested delivery window", () => {
  expect(
    barriers(normalize(example({ arrivalWindow: null })), policy.parse({ deadline: "2028-01-01" }))
      .missing,
  ).toContain("Delivery window");
});
