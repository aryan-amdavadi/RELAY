import { describe, expect, it } from "vitest";
import { objective, result, task } from "./contracts";

const base = {
  id: "018f5c4a-4a1b-7c21-90ab-8b83afbd2201",
  revision: 1,
  inquiryId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2202",
  categories: ["supplier"],
  quantity: 10_000,
  unit: "pieces",
  permittedSources: ["authorized-suppliers"],
  permittedCapabilities: ["supplier.search"],
};

describe("discovery objective contracts", () => {
  it("normalizes versioned defaults without accepting client authority fields", () => {
    const parsed = objective.parse(base);
    expect(parsed.schema).toBe(1);
    expect(parsed.engine).toBe("discovery-1");
    expect(parsed.budget.maxTasks).toBe(32);
    expect("buyerId" in parsed).toBe(false);
    expect(objective.safeParse({ ...base, buyerId: "client-controlled" }).success).toBe(false);
  });

  it("rejects unsupported categories, duplicate grants and oversized budgets", () => {
    expect(objective.safeParse({ ...base, categories: ["internet-crawl"] }).success).toBe(false);
    expect(
      objective.safeParse({ ...base, permittedCapabilities: ["supplier.search", "supplier.search"] })
        .success,
    ).toBe(false);
    expect(objective.safeParse({ ...base, budget: { maxTasks: 101 } }).success).toBe(false);
  });

  it("rejects contradictory capability and commercial permissions", () => {
    expect(
      objective.safeParse({
        ...base,
        permittedCapabilities: ["supplier.search"],
        prohibitedCapabilities: ["supplier.search"],
      }).success,
    ).toBe(false);
    expect(
      objective.safeParse({
        ...base,
        commercial: { maxTotalPaise: 10_000, priceOperator: null },
      }).success,
    ).toBe(false);
  });

  it("requires source revisions to accompany every optional pinned source", () => {
    expect(objective.safeParse({ ...base, offerId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2204" }).success).toBe(false);
    expect(
      objective.safeParse({
        ...base,
        offerId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2204",
        offerRevision: 3,
      }).success,
    ).toBe(true);
  });

  it("keeps task states and run termination separately validated", () => {
    const value = {
      id: "a".repeat(64),
      objectiveId: base.id,
      capability: "supplier.search",
      capabilityVersion: 1,
      input: {},
      dependencies: [],
      priority: 50,
      reason: "Find published suppliers for the confirmed scope.",
      estimatedSteps: 1,
      requiredPermissions: ["supplier.read"],
      evidenceRequirements: [],
      state: "blocked",
      attempts: 0,
      outputReferences: [],
      error: null,
    };
    expect(task.parse(value).state).toBe("blocked");
    expect(task.safeParse({ ...value, state: "completed", attempts: 2 }).success).toBe(false);
  });

  it("rejects result accounting that exceeds engine limits", () => {
    const value = {
      schema: 1,
      engine: "discovery-1",
      objectiveId: base.id,
      runId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2203",
      revision: 1,
      state: "partial",
      termination: "budget-exhausted",
      tasks: [],
      completedTasks: 0,
      findings: [],
      evidence: [],
      budgetUsed: { steps: 0, candidates: 0, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 },
    };
    expect(result.parse(value).termination).toBe("budget-exhausted");
    expect(result.safeParse({ ...value, budgetUsed: { ...value.budgetUsed, candidates: 501 } }).success).toBe(false);
  });
});
