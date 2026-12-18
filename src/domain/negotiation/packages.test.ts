import { expect, it } from "vitest";
import { packages } from "./packages";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
it("constructs only requested terms and leaves the input unchanged", () => {
  const x = normalize(example());
  expect([...packages(x, policy.parse({}))]).toEqual([]);
  expect(
    [...packages(x, policy.parse({ allow: ["days", "unit"], request: { unit: 28000, days: 15 } }))].map(
      (r) => r.family,
    ),
  ).toEqual(["Payment", "Price", "Balanced bundle"]);
  expect(x.input.unitMinor).toBe(29000);
});
