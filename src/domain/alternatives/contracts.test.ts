import { expect, it } from "vitest";
import { settings, resultRef, reference } from "./contracts";
it("rejects unauthorised fields, contradictory filters and unsafe budgets", () => {
  for (const v of [
    { budget: 257 },
    { limit: 33 },
    { categories: ["schedule", "schedule"] },
    { preferred: "a", exclude: ["a"] },
    { approval: true },
    { weights: {} },
    { extension: -1 },
  ])
    expect(settings.safeParse(v).success).toBe(false);
  expect(reference.safeParse({ id: crypto.randomUUID(), head: 0 }).success).toBe(false);
  expect(resultRef.safeParse({ key: "a".repeat(64), status: "CONDITIONAL", score: 100 }).success).toBe(
    false,
  );
  expect(settings.parse({}).budget).toBe(64);
});
