import { expect, it } from "vitest";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { exposure, difference } from "./cost";
it("keeps advance separate, rounds per piece and discounts only with an explicit rate", () => {
  const x = normalize(
    example(
      {},
      {
        extras: [
          { key: "tooling", disposition: "EXTRA", amount: 80 },
          { key: "deposit", disposition: "ADVANCE", amount: 100 },
        ],
      },
    ),
  );
  const a = exposure(x, 30);
  expect(a).toMatchObject({ total: 4350080, before: 100, unit: 29001, present: null });
  expect(exposure(x, 365, 10000).present).toBe(2175090);
  expect(difference(a, exposure(normalize(example()))).saving).toBe(80);
});
