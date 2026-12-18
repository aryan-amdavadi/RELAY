import { expect, it } from "vitest";
import { fixture } from "./fixture";
import { assess } from "./evaluate";
import { original } from "./changes";
import { settings } from "./contracts";
import { scenario } from "../simulation/model";
import { replay } from "./replay";
it("blocks a plausible offer when the same disruption exceeds the ceiling", () => {
  const x = fixture(),
    a = assess(x, settings.parse({}), original(x));
  expect(replay(a, []).status).toBe("FEASIBLE");
  expect(replay(a, [scenario.parse({ added: [2500000, 2500000] })]).status).toBe("REJECTED");
});
