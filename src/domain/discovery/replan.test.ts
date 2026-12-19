import { describe, expect, it } from "vitest";
import { adaptDiscoveryPlan } from "./replan";

const objectiveId = "00000000-0000-4000-8000-000000000001";
const current = {
  id: "a".repeat(64), objectiveId, capability: "supplier.search" as const, capabilityVersion: 1 as const,
  input: { inquiryId: objectiveId, inquiryRevision: 1, limit: 5 }, dependencies: [], priority: 50,
  reason: "Initial bounded search", estimatedSteps: 1, requiredPermissions: ["supplier.search"],
  evidenceRequirements: ["current approved supplier evidence"], state: "completed" as const, attempts: 1,
  outputReferences: [], error: null,
};
const proposed = {
  ...current, id: "b".repeat(64), capability: "evidence.gaps" as const, reason: "Review new gaps",
  dependencies: [current.id], state: "planned" as const, attempts: 0,
};
const base = {
  objectiveId, permittedCapabilities: ["supplier.search", "evidence.gaps"] as const, maxTasks: 4,
  revision: 0, maxRevisions: 2, currentTasks: [current], proposedTasks: [{ task: proposed, justificationEvidenceRefs: ["c".repeat(64)] }],
  observedEvidenceRefs: ["c".repeat(64)], previouslyObservedEvidenceRefs: [],
};

describe("bounded adaptive discovery replanning", () => {
  it("adds new permitted tasks justified by novel evidence and preserves prior tasks", () => {
    const result = adaptDiscoveryPlan(base);
    expect(result).toMatchObject({ status: "revised", revision: 1, addedTaskIds: [proposed.id] });
    expect(result.tasks.find((item) => item.id === current.id)).toEqual(current);
  });

  it("stops repeated evidence and caps plan revisions", () => {
    expect(adaptDiscoveryPlan({ ...base, previouslyObservedEvidenceRefs: base.observedEvidenceRefs }).status).toBe("no-progress");
    expect(adaptDiscoveryPlan({ ...base, revision: 2 }).status).toBe("revision-limit");
  });

  it("rejects permission expansion, objective changes, task overflow and invalid dependencies", () => {
    expect(adaptDiscoveryPlan({ ...base, proposedTasks: [{ task: { ...proposed, capability: "negotiation.evaluate" }, justificationEvidenceRefs: base.observedEvidenceRefs }] }).status).toBe("scope-blocked");
    expect(adaptDiscoveryPlan({ ...base, proposedTasks: [{ task: { ...proposed, objectiveId: "00000000-0000-4000-8000-000000000002" }, justificationEvidenceRefs: base.observedEvidenceRefs }] }).status).toBe("scope-blocked");
    expect(adaptDiscoveryPlan({ ...base, maxTasks: 1 }).status).toBe("task-limit");
    expect(adaptDiscoveryPlan({ ...base, proposedTasks: [{ task: { ...proposed, dependencies: ["d".repeat(64)] }, justificationEvidenceRefs: base.observedEvidenceRefs }] }).status).toBe("invalid-dependency");
  });
});
