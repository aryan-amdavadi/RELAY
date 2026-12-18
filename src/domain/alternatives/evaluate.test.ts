import { expect, it } from "vitest";
import { assess } from "./evaluate";
import { original } from "./changes";
import { settings } from "./contracts";
import { fixture } from "./fixture";
it("keeps shared capacity failures above missing declarations", () => {
  const x = fixture(true),
    a = original(x);
  x.parts[0].candidate.terms.capacity = 160;
  x.parts[1].candidate.terms.quality = null;
  expect(assess(x, settings.parse({}), a).status).toBe("REJECTED");
});
