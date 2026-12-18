import { expect, it } from "vitest";
import { fixture } from "./fixture";
import { settings } from "./contracts";
import { assess } from "./evaluate";
import { original } from "./changes";
import { replay } from "./replay";
import { compare } from "./compare";
it("compares delivery and all-in cost without mutating the source", () => {
  const x = fixture(),
    alt = x.options[1];
  alt.quote!.base = 1900000;
  alt.terms.arrival = [2, 2];
  const a = { ...original(x), parts: [{ candidate: alt, count: 150 }] };
  const copy = structuredClone(x);
  const f = (p: typeof a) => replay(assess(x, settings.parse({}), p), []);
  expect(compare(x, a, f(original(x)), f(a)).difference).toMatchObject({
    hours: 24,
    low: -200000,
    moved: 150,
  });
  expect(x).toEqual(copy);
});
