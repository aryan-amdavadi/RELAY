import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { example } from "../pricing/example";
import { discoverNegotiation } from "./negotiation";

const pin = "00000000-0000-4000-8000-000000000004";
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value) ?? "").digest("hex");
const base = {
  expectedSource: { id: pin, revision: 4 }, resolvedSource: { id: pin, revision: 4 },
  study: { input: example(), others: [], entries: [], stamp: "synthetic" },
  policy: { allow: ["unit", "shift"], request: { unit: 28000, shift: 1 }, concessions: 1 },
  budget: { maxEvaluations: 20, usedEvaluations: 1 },
};

describe("Phase 12 discovery integration", () => {
  it("runs bounded negotiation analysis and returns only a confidential safe summary", () => {
    const result = discoverNegotiation(base, hash);
    expect(result.status).toBe("completed");
    expect(result.evaluationsUsed).toBeLessThanOrEqual(19);
    expect(result.results.FEASIBLE).toBe(1);
    expect(JSON.stringify(result)).not.toMatch(/floor|BATNA|28000|reservation/i);
    expect(result.confidential).toBe(true);
  });

  it("blocks stale pins, exhausted budget and cancelled analysis", () => {
    expect(discoverNegotiation({ ...base, resolvedSource: { id: pin, revision: 5 } }, hash).status).toBe("source-stale");
    expect(discoverNegotiation({ ...base, budget: { maxEvaluations: 1, usedEvaluations: 1 } }, hash).status).toBe("budget-exhausted");
    expect(discoverNegotiation(base, hash, () => true).status).toBe("cancelled");
  });

  it("rejects malformed policy without returning private details", () => {
    expect(discoverNegotiation({ ...base, policy: { secret: "private" } }, hash)).toMatchObject({ status: "invalid", confidential: true });
  });
});
