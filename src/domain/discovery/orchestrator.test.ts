import { describe, expect, it, vi } from "vitest";
import { objective, task as taskSchema, type Task } from "./contracts";
import { executeDiscovery, InvalidDiscoveryPlan } from "./orchestrator";
import { evaluatePolicy } from "./policy";

const goal = (budget = {}) => objective.parse({
  id: "018f5c4a-4a1b-7c21-90ab-8b83afbd2201",
  revision: 1,
  inquiryId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2202",
  categories: ["supplier"],
  quantity: 10,
  unit: "pieces",
  permittedSources: ["inquiry", "authorized-suppliers"],
  permittedCapabilities: ["supplier.search"],
  budget,
});
const make = (letter: string, dependencies: string[] = []): Task => taskSchema.parse({
  id: letter.repeat(64),
  objectiveId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2201",
  capability: "supplier.search",
  capabilityVersion: 1,
  input: { inquiryId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2202", inquiryRevision: 1 },
  dependencies: dependencies.map((id) => id.repeat(64)),
  priority: 50,
  reason: "Synthetic discovery task.",
  estimatedSteps: 1,
  requiredPermissions: ["supplier.read"],
  evidenceRequirements: [],
  state: dependencies.length ? "planned" : "ready",
  attempts: 0,
  outputReferences: [],
  error: null,
});
const policy = (authorized = true) => evaluatePolicy({
  authorized,
  tenantScoped: true,
  capability: "supplier.search",
  source: "authorized-suppliers",
  permittedCapabilities: ["supplier.search"],
  prohibitedCapabilities: [],
  permittedSources: ["authorized-suppliers"],
  requiredApproval: false,
  approvalGranted: false,
  evidenceSufficient: true,
  budgetAvailable: true,
  cancelled: false,
  sourceCurrent: true,
  commercialWithinScope: true,
  dataAllowed: true,
});
const finding = { id: "synthetic-1", kind: "supplier", title: "Fictional supplier", status: "conditional", evidenceRefs: ["public-claim"] };
function options(executors: Parameters<typeof executeDiscovery>[2]["executors"], authorize = () => policy(), cancelled = () => false) {
  return { runId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2203", startedAtMs: 100, nowMs: () => 101, cancelled, authorize, executors };
}

describe("bounded discovery orchestrator", () => {
  it("revalidates policy, validates outputs and executes only dependency-ready tasks", async () => {
    const root = make("a");
    const child = make("b", ["a"]);
    const authorize = vi.fn(() => policy());
    const execute = vi.fn(async (_task: Task, dependencies: readonly unknown[]) => ({
      records: dependencies.length ? [] : [finding],
      truncated: false,
    }));
    const result = await executeDiscovery(goal(), [child, root], options({ "supplier.search": execute }, authorize));
    expect(result.state).toBe("completed");
    expect(result.completedTasks).toBe(2);
    expect(result.findings).toEqual([finding]);
    expect(result.budgetUsed).toMatchObject({ steps: 2, candidates: 40 });
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(execute).toHaveBeenCalledTimes(2);
    expect(execute.mock.calls[1][1]).toEqual([finding]);
  });

  it("never invokes a denied capability and blocks dependent work", async () => {
    const root = make("a");
    const child = make("b", ["a"]);
    const execute = vi.fn(async () => ({ records: [], truncated: false }));
    const result = await executeDiscovery(goal(), [root, child], options({ "supplier.search": execute }, () => policy(false)));
    expect(execute).not.toHaveBeenCalled();
    expect(result.termination).toBe("policy-blocked");
    expect(result.tasks.map((item) => item.state)).toEqual(["skipped-policy", "blocked"]);
  });

  it("blocks dependents after invalid output and reports a partial failure", async () => {
    const root = make("a");
    const child = make("b", ["a"]);
    const result = await executeDiscovery(goal(), [root, child], options({ "supplier.search": async () => ({ records: "invalid", truncated: false }) }));
    expect(result.termination).toBe("partial-failure");
    expect(result.tasks.map((item) => item.state)).toEqual(["failed", "blocked"]);
  });

  it("charges the parent budget before execution and stops after cancellation", async () => {
    const call = vi.fn(async () => ({ records: [], truncated: false }));
    const limited = await executeDiscovery(goal({ maxCandidates: 10 }), [make("a")], options({ "supplier.search": call }));
    expect(limited.termination).toBe("budget-exhausted");
    expect(limited.tasks[0].state).toBe("budget-exhausted");
    expect(call).not.toHaveBeenCalled();
    const stopped = await executeDiscovery(goal(), [make("a")], options({ "supplier.search": call }, () => policy(), () => true));
    expect(stopped.termination).toBe("cancelled");
    expect(stopped.tasks[0].state).toBe("cancelled");
    expect(call).not.toHaveBeenCalled();
  });

  it("rejects malformed dependency plans before invoking any executor", async () => {
    await expect(executeDiscovery(goal(), [{}, {}], options({}))).rejects.toBeInstanceOf(InvalidDiscoveryPlan);
  });
});
