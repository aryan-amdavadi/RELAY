import { describe, expect, it } from "vitest";
import { rankOpportunities, rankingSensitivity } from "./rank";

const candidate = (n: string, change: Record<string, unknown> = {}) => ({
  id: n.repeat(64), status: "feasible", mandatoryEvidenceComplete: true,
  costPaise: 5000, deliveryDays: 5, evidenceScore: 80, riskScore: 20, ...change,
});
const base = { reference: { maxCostPaise: 10000, maxDeliveryDays: 10 }, weights: { cost: 25, delivery: 25, evidence: 25, risk: 25 } };

describe("multi-objective opportunity ranking", () => {
  it("ranks by explicit weights and assigns Pareto fronts", () => {
    const result = rankOpportunities({ ...base, candidates: [candidate("a"), candidate("b", { costPaise: 3000, deliveryDays: 8 }), candidate("c", { costPaise: 4000, deliveryDays: 8, evidenceScore: 60, riskScore: 30 })] });
    expect(result[0].paretoFront).toBe(1);
    expect(result.find((row) => row.id === "b".repeat(64))?.paretoFront).toBe(1);
    expect(result.find((row) => row.id === "c".repeat(64))?.paretoFront).toBe(2);
  });

  it("never ranks conditional, infeasible, unknown or mandatory-evidence-incomplete candidates", () => {
    const result = rankOpportunities({ ...base, candidates: [candidate("a", { status: "conditional" }), candidate("b", { mandatoryEvidenceComplete: false }), candidate("c", { costPaise: null })] });
    expect(result.every((row) => !row.eligible && row.weightedScore === null && row.paretoFront === null)).toBe(true);
  });

  it("rejects duplicate identities and all-zero weights", () => {
    expect(() => rankOpportunities({ ...base, candidates: [candidate("a"), candidate("a")] })).toThrow();
    expect(() => rankOpportunities({ ...base, weights: { cost: 0, delivery: 0, evidence: 0, risk: 0 }, candidates: [] })).toThrow();
  });
});

it("shows a weight-driven reversal while keeping conditional quotes out of every ranking",()=>{
  const comparison=rankingSensitivity({...base,candidates:[
    candidate("a",{deliveryDays:2}),candidate("b",{costPaise:2000,deliveryDays:8}),
    candidate("c",{status:"conditional",costPaise:1,deliveryDays:1})
  ]});
  expect(comparison.costFirst).toEqual(["b".repeat(64),"a".repeat(64)]);
  expect(comparison.deliveryFirst).toEqual(["a".repeat(64),"b".repeat(64)]);
  expect(comparison.selected).toEqual(["a".repeat(64),"b".repeat(64)]);
});
