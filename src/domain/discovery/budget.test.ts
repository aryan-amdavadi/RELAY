import { describe, expect, it } from "vitest";
import { objective } from "./contracts";
import { budgetSnapshot, createBudgetLedger, reserveTask } from "./budget";

const goal = objective.parse({
  id: "018f5c4a-4a1b-7c21-90ab-8b83afbd2201",
  revision: 1,
  inquiryId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2202",
  categories: ["risk"],
  quantity: 5,
  unit: "pieces",
  permittedSources: ["inquiry"],
  permittedCapabilities: ["simulation.run"],
  budget: { maxTasks: 2, maxSteps: 5, maxCandidates: 10, maxGraphNodes: 4, maxSimulations: 1, maxAlternativeEvaluations: 1, maxNegotiationEvaluations: 1, maxDurationMs: 1000 },
});
const zero = { steps: 0, candidates: 0, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 };

describe("discovery execution budget governor", () => {
  it("reserves nested resource costs atomically and monotonically", () => {
    const ledger = createBudgetLedger(goal, 100);
    const first = reserveTask(ledger, { ...zero, steps: 2, candidates: 4, simulations: 1 }, 101);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(budgetSnapshot(first.ledger)).toMatchObject({ steps: 2, candidates: 4, simulations: 1 });
    expect(ledger.used.steps).toBe(0);
    expect(reserveTask(first.ledger, { ...zero, steps: 1 }, 102)).toMatchObject({ ok: true, ledger: { used: { tasks: 2, steps: 3 } } });
  });

  it("rejects an over-budget nested call without charging any dimension", () => {
    const ledger = createBudgetLedger(goal, 100);
    const result = reserveTask(ledger, { ...zero, steps: 1, simulations: 2, candidates: 3 }, 101);
    expect(result).toEqual({ ok: false, reason: "simulation-limit" });
    expect(ledger.used).toEqual({ tasks: 0, ...zero });
  });

  it("blocks task creation after the task limit is reached", () => {
    let ledger = createBudgetLedger(goal, 100);
    for (let i = 0; i < 2; i += 1) {
      const next = reserveTask(ledger, zero, 101);
      if (!next.ok) throw new Error("Unexpected task budget exhaustion");
      ledger = next.ledger;
    }
    expect(reserveTask(ledger, zero, 102)).toEqual({ ok: false, reason: "task-limit" });
  });

  it.each([
    [{ steps: 6 }, "step-limit"],
    [{ candidates: 11 }, "candidate-limit"],
    [{ graphNodes: 5 }, "graph-limit"],
    [{ alternatives: 2 }, "alternative-limit"],
    [{ negotiations: 2 }, "negotiation-limit"],
  ])("blocks the exact exceeded resource", (cost, reason) => {
    const ledger = createBudgetLedger(goal, 100);
    const result = reserveTask(ledger, { ...zero, ...cost }, 101);
    expect(result).toMatchObject({ ok: false, reason });
  });

  it("enforces duration at the boundary and rejects malformed costs", () => {
    const ledger = createBudgetLedger(goal, 100);
    expect(reserveTask(ledger, zero, 1100)).toEqual({ ok: false, reason: "duration-exhausted" });
    expect(reserveTask(ledger, { ...zero, steps: -1 }, 101)).toEqual({ ok: false, reason: "invalid-cost" });
  });
});
