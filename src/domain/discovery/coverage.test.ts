import { describe, expect, it } from "vitest";
import { evaluateObjectiveCoverage } from "./coverage";

const base = {
  requirements: [{ id: "capacity", mandatory: true, outcome: "met" }, { id: "delivery", mandatory: true, outcome: "met" }],
  requiredCapabilities: ["supplier.search", "evidence.gaps"],
  tasks: [{ capability: "supplier.search", state: "completed" }, { capability: "evidence.gaps", state: "completed" }],
  searchComplete: true, sourceStale: false, budgetExhausted: false, cancelled: false,
};

describe("objective coverage and termination", () => {
  it("reports satisfied only after mandatory requirements and required tasks complete", () => {
    expect(evaluateObjectiveCoverage(base)).toMatchObject({ satisfied: true, percentage: 100, termination: "objective-satisfied" });
  });

  it("distinguishes unknown, unmet, policy, budget, cancellation and stale-source stops", () => {
    expect(evaluateObjectiveCoverage({ ...base, requirements: [{ id: "capacity", mandatory: true, outcome: "unknown" }] }).termination).toBe("insufficient-evidence");
    expect(evaluateObjectiveCoverage({ ...base, requirements: [{ id: "capacity", mandatory: true, outcome: "not-met" }] }).termination).toBe("search-exhausted");
    expect(evaluateObjectiveCoverage({ ...base, tasks: [{ capability: "supplier.search", state: "skipped-policy" }] }).termination).toBe("policy-blocked");
    expect(evaluateObjectiveCoverage({ ...base, budgetExhausted: true }).termination).toBe("budget-exhausted");
    expect(evaluateObjectiveCoverage({ ...base, cancelled: true }).termination).toBe("cancelled");
    expect(evaluateObjectiveCoverage({ ...base, sourceStale: true }).termination).toBe("source-stale");
  });

  it("rejects duplicate requirements and never claims satisfaction with incomplete capabilities", () => {
    expect(() => evaluateObjectiveCoverage({ ...base, requirements: [base.requirements[0], base.requirements[0]] })).toThrow();
    expect(evaluateObjectiveCoverage({ ...base, tasks: [{ capability: "supplier.search", state: "completed" }] })).toMatchObject({ satisfied: false, termination: "no-useful-tasks", incompleteCapabilities: ["evidence.gaps"] });
  });
});
