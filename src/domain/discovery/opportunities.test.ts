import { describe, expect, it } from "vitest";
import { discoverOpportunities } from "./opportunities";

function hash() {
  const ids = new Map<string, string>();
  let next = 1;
  return (value: string) => {
    let id = ids.get(value);
    if (!id) {
      id = next.toString(16).padStart(64, "0");
      ids.set(value, id);
      next += 1;
    }
    return id;
  };
}
const base = {
  objectiveId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2201",
  quantity: 150,
  candidates: [
    { id: "a".repeat(64), name: "Fictional Supplier", outcome: "COMPATIBLE", evidenceRefs: ["published-snapshot:a"], checks: [{ dimension: "material", mandatory: true, verdict: "PASS", reason: "Declared match" }] },
    { id: "b".repeat(64), name: "Conditional Supplier", outcome: "NEEDS_CONFIRMATION", evidenceRefs: ["published-snapshot:b"], checks: [{ dimension: "capacity", mandatory: true, verdict: "UNKNOWN", reason: "No current capacity declaration" }] },
  ],
  coalitions: [
    { id: "c".repeat(64), status: "HYPOTHETICAL_ELIGIBLE", evidenceRefs: ["published-allocation:c"], issues: [] },
    { id: "d".repeat(64), status: "CONFLICT", evidenceRefs: ["published-allocation:d"], issues: ["scope mismatch"] },
  ],
  simulations: [{ id: "e".repeat(64), risk: "HIGH", evidenceRefs: ["simulation:e"], description: "A supplier disruption creates a delivery risk." }],
  commercialIssues: [
    { id: "f".repeat(64), kind: "unpriced-charge", amountPaise: 250_000, confirmed: false, evidenceRefs: ["offer:f"] },
    { id: "1".repeat(64), kind: "cash-exposure", amountPaise: 125_000, confirmed: true, evidenceRefs: ["offer:1"] },
  ],
};

describe("evidence-grounded opportunities", () => {
  it("distinguishes technical fit, evidence gaps and hypothetical coalitions", () => {
    const opportunities = discoverOpportunities(base, hash());
    expect(opportunities.map((item) => item.kind)).toEqual([
      "supplier-fit",
      "supplier-evidence-gap",
      "hypothetical-coalition",
      "fulfillment-risk",
      "commercial-review",
      "commercial-review",
    ]);
    expect(opportunities[0]).toMatchObject({ status: "technical-fit-only", amountPaise: null, nonbinding: true });
    expect(opportunities[0].unresolved).toContain("Supplier capacity, delivered quotation and acceptance remain separate evidence.");
    expect(opportunities.some((item) => item.relatedIds.includes("d".repeat(64)))).toBe(false);
  });

  it("never infers savings from unconfirmed price signals and preserves exact paise only when confirmed", () => {
    const opportunities = discoverOpportunities(base, hash()).filter((item) => item.kind === "commercial-review");
    expect(opportunities[0].amountPaise).toBeNull();
    expect(opportunities[0].unresolved).toHaveLength(1);
    expect(opportunities[1].amountPaise).toBe(125_000);
  });

  it("requires provenance and rejects malformed unsupported evidence records", () => {
    expect(() => discoverOpportunities({ ...base, coalitions: [{ ...base.coalitions[0], evidenceRefs: [] }] }, hash())).toThrow();
    expect(() => discoverOpportunities({ ...base, candidates: [{ ...base.candidates[0], outcome: "FEASIBLE" }] }, hash())).toThrow();
  });
});
