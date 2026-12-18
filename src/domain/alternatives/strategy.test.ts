import { expect, it } from "vitest";
import { strategy } from "./strategy";
import { fixture } from "./fixture";
import { settings } from "./contracts";
import { assess } from "./evaluate";
import { original } from "./changes";
import { replay } from "./replay";
import { compare } from "./compare";
it("exposes shared constraints and tests one day without claiming independence", () => {
  const x = fixture(true);
  x.graph.deadline = 9;
  const a = original(x),
    s = settings.parse({}),
    r = replay(assess(x, s, a), []);
  const y = strategy(r, compare(x, a, r, r), s);
  expect(y.burden).toBe(0);
  expect(y.risk).toMatchObject({ shared: 1, concentration: 1, oneDay: "CONFLICT" });
});
