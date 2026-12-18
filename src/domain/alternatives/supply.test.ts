import { expect, it } from "vitest";
import { discover, evidence } from "./supply";
import { settings } from "./contracts";
import { fixture } from "./fixture";
it("drops unavailable options before counting and distinguishes stale claims", () => {
  const x = fixture();
  x.options[1].active = false;
  x.options[0].fresh = false;
  expect(discover(x, settings.parse({})).map(evidence)).toEqual(["stale"]);
  expect(() => discover(x, settings.parse({ preferred: "other" }))).toThrow();
});
