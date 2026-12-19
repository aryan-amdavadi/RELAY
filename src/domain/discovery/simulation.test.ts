import { describe, expect, it } from "vitest";
import { gift } from "../simulation/gift";
import { discoverSimulation } from "./simulation";

const pin = "00000000-0000-4000-8000-000000000001";
const base = {
  expectedSource: { id: pin, revision: 3 }, resolvedSource: { id: pin, revision: 3 },
  model: gift(), scenarios: [{ name: "baseline" }, { name: "delay", changes: [{ task: "make0", delay: 1 }] }],
  budget: { maxSimulations: 4, usedSimulations: 1 },
};

describe("Phase 10 discovery integration", () => {
  it("uses the deterministic simulation engine within the remaining parent budget", () => {
    expect(discoverSimulation(base)).toMatchObject({ status: "completed", sourceRevision: 3, simulationsUsed: 2, results: [{ scenario: 0 }, { scenario: 1 }] });
  });

  it("fails closed on stale pins, exhausted budgets and cancellation", () => {
    expect(discoverSimulation({ ...base, resolvedSource: { id: pin, revision: 4 } }).status).toBe("source-stale");
    expect(discoverSimulation({ ...base, budget: { maxSimulations: 1, usedSimulations: 1 } }).status).toBe("budget-exhausted");
    expect(discoverSimulation(base, () => true)).toMatchObject({ status: "cancelled", results: [], simulationsUsed: 0 });
  });

  it("does not expose partial results after a later scenario fails validation", () => {
    expect(discoverSimulation({ ...base, scenarios: [{ name: "valid" }, { name: "invalid", changes: [{ task: "not-present" }] }] })).toMatchObject({ status: "invalid", results: [], simulationsUsed: 0 });
  });
});
