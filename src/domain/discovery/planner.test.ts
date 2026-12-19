import { describe, expect, it } from "vitest";
import { task as taskSchema } from "./contracts";
import { planTasks, refreshTaskReadiness } from "./planner";

function make(id: string, dependencies: string[] = [], priority = 50) {
  return taskSchema.parse({
    id: id.repeat(64),
    objectiveId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2201",
    capability: "supplier.search",
    capabilityVersion: 1,
    input: { inquiryId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2202", inquiryRevision: 1 },
    dependencies: dependencies.map((x) => x.repeat(64)),
    priority,
    reason: "Synthetic dependency planner task.",
    estimatedSteps: 1,
    requiredPermissions: ["supplier.read"],
    evidenceRequirements: [],
    state: dependencies.length ? "planned" : "ready",
    attempts: 0,
    outputReferences: [],
    error: null,
  });
}

describe("discovery dependency planner", () => {
  it("builds deterministic topological batches with priority and stable identity ordering", () => {
    const a = make("a", [], 30);
    const b = make("b", [], 90);
    const c = make("c", ["a", "b"], 100);
    const d = make("d", ["a"], 40);
    const plan = planTasks([d, c, a, b]);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.batches).toEqual([[b.id, a.id], [c.id, d.id]]);
    expect(plan.tasks[0].state).toBe("ready");
    expect(plan.tasks.at(-1)?.state).toBe("planned");
  });

  it("rejects missing dependencies, duplicate task IDs and cycles", () => {
    const a = make("a");
    expect(planTasks([make("b", ["c"])]).ok).toBe(false);
    expect(planTasks([a, a]).ok).toBe(false);
    const c = make("c", ["d"]);
    const d = make("d", ["c"]);
    const cycle = planTasks([c, d]);
    expect(cycle).toMatchObject({ ok: false, errors: [{ code: "cycle" }] });
  });

  it("unblocks dependents only after success and blocks them after dependency failure", () => {
    const first = make("a");
    const next = make("b", ["a"]);
    expect(refreshTaskReadiness([first, next], new Set(), new Set())[1].state).toBe("planned");
    expect(refreshTaskReadiness([first, next], new Set([first.id]), new Set())[1].state).toBe("ready");
    expect(refreshTaskReadiness([first, next], new Set(), new Set([first.id]))[1]).toMatchObject({ state: "blocked", error: "capability" });
  });
});
