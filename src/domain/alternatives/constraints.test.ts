import { expect, it } from "vitest";
import { verdict, rules } from "./constraints";
import { settings } from "./contracts";
it("prioritizes any mandatory failure and blocks missing certifications", () => {
  const r = rules([], [], settings.parse({ preferred: "a", certifications: ["test"] }));
  expect(verdict(r)).toBe("CONDITIONAL");
  expect(verdict(r.slice(0, 1))).toBe("FEASIBLE");
  expect(verdict([...r, { kind: "hard", outcome: "fail", reason: "grade" }])).toBe("REJECTED");
});
