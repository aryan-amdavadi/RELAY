import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { fixture } from "../alternatives/fixture";
import { discoverAlternatives } from "./alternatives";

const pin = "00000000-0000-4000-8000-000000000003";
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const base = {
  expectedSource: { id: pin, revision: 2 }, resolvedSource: { id: pin, revision: 2 },
  study: fixture(), settings: { budget: 8, limit: 3 },
  budget: { maxEvaluations: 12, usedEvaluations: 2 },
};

describe("Phase 11 discovery integration", () => {
  it("uses the existing bounded alternative finder under the remaining parent budget", () => {
    const result = discoverAlternatives(base, hash);
    expect(result.status).toBe("completed");
    expect(result.evaluationsUsed).toBeLessThanOrEqual(10);
    expect(result.report?.rows.length).toBeLessThanOrEqual(3);
  });

  it("blocks stale pins, exhausted budgets and cancellation", () => {
    expect(discoverAlternatives({ ...base, resolvedSource: { id: pin, revision: 3 } }, hash).status).toBe("source-stale");
    expect(discoverAlternatives({ ...base, budget: { maxEvaluations: 2, usedEvaluations: 2 } }, hash).status).toBe("budget-exhausted");
    expect(discoverAlternatives(base, hash, () => true)).toMatchObject({ status: "cancelled", report: null, evaluationsUsed: 0 });
  });

  it("rejects invalid settings and an invalid authorized study", () => {
    expect(discoverAlternatives({ ...base, settings: { arbitrary: true } }, hash).status).toBe("invalid");
    expect(discoverAlternatives({ ...base, study: { ...base.study, stamp: "" } }, hash).status).toBe("invalid");
  });
});
