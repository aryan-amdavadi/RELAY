import { expect, it } from "vitest";
import { describe } from "./changes";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
it("distinguishes a requested reduction from timing conceded", () => {
  const d = describe(normalize(example()), policy.parse({}), { unit: 27000, shift: 1, quantity: 150 });
  expect(d.map((v) => [v.key, v.give])).toEqual([
    ["shift", true],
    ["unit", false],
  ]);
});
