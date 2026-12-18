import { expect, it } from "vitest";
import { fixture } from "./fixture";
import { settings } from "./contracts";
import { generate } from "./generate";
import { canonical } from "./changes";
it("finds joint changes once, obeys caps and suppresses cancelled work", () => {
  const x = fixture(true),
    s = settings.parse({ categories: ["supplier"] });
  const y = generate(x, s);
  expect(new Set(y.choices.map(canonical)).size).toBe(3);
  expect(y.termination).toBe("EXHAUSTIVE");
  expect(generate(x, { ...s, budget: 1 }).termination).toBe("EXHAUSTED");
  expect(generate(x, s, () => true).choices).toEqual([]);
  expect(generate(x, { ...s, depth: 1 }).termination).toBe("BOUNDED");
});
