import { expect, it } from "vitest";
import { extension, authorized, review } from "./approval";
it("scopes review to one actor, source, revision and change without granting feasibility", () => {
  const a = { actor: "a", key: "v", revision: 1, stamp: "x" };
  expect(authorized(a, a)).toBe(true);
  for (const edit of [{ actor: "b" }, { key: "u" }, { revision: 2 }, { stamp: "y" }])
    expect(authorized(a, { ...a, ...edit })).toBe(false);
  expect(extension(12, 2)?.proposed).toBe(14);
  expect(review([{ kind: "conditional", outcome: "approval", reason: "date" }], true)[0].outcome).toBe(
    "unknown",
  );
});
