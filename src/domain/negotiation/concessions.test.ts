import { expect, it } from "vitest";
import { ladder } from "./concessions";
import { describe } from "./changes";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
it("counts concessions across rounds without spending approval twice", () => {
  const p = policy.parse({ concessions: 1, allow: ["shift", "unit"], approve: ["shift"] });
  const d = describe(normalize(example()), p, { shift: 1, unit: 20000 });
  expect(ladder(d, p, 0)).toMatchObject({
    approval: true,
    remaining: 0,
    steps: [{ reciprocal: ["unit"] }],
  });
  expect(ladder(d, p, 1).exhausted).toBe(true);
});
