import { expect, it } from "vitest";
import { fixture } from "./fixture";
import { replace, rosters } from "./coalitions";
import { settings } from "./contracts";
it("replaces only one stage without mutating reviewed participants", () => {
  const x = fixture(true);
  const { menus } = rosters(x, settings.parse({ categories: ["coalition"] }), x.options);
  const y = replace(x.parts, menus[0][1]);
  expect(y.map((p) => p.candidate.supplier)).toEqual(["two", "one"]);
  expect(x.parts[0].candidate.supplier).toBe("one");
});
