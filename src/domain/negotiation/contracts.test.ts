import { expect, it } from "vitest";
import { policy, source, result } from "./contracts";
it("requires explicit permission and a pinned plan", () => {
  expect(policy.parse({}).allow).toEqual([]);
  for (const data of [
    { request: { unit: 10 } },
    { allow: ["days"], prohibit: ["days"] },
    { budget: 129 },
    { approve: ["shift"] },
    { allow: ["unit"], request: { unit: -1 } },
    { send: true },
  ])
    expect(policy.safeParse(data).success).toBe(false);
  expect(
    source.safeParse({
      brief: crypto.randomUUID(),
      inquiry: crypto.randomUUID(),
      number: 1,
      revision: 1,
      alternative: 1,
    }).success,
  ).toBe(false);
  expect(result.safeParse({ key: "1".repeat(64), status: "APPROVAL", score: 1 }).success).toBe(false);
});
