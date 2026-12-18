import { expect, it } from "vitest";
import { fixture } from "./fixture";
import { canonical, changed, original } from "./changes";
it("preserves identity through permutation and accounts for moved units", () => {
  const x = fixture(true),
    a = original(x);
  expect(canonical({ ...a, parts: [...a.parts].reverse() })).toBe(canonical(a));
  expect(
    changed(x, { ...a, parts: [{ candidate: x.options[1], count: 150 }, x.parts[1]] }).delta[0].moved,
  ).toBe(150);
});
