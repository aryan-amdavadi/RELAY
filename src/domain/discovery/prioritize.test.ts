import { describe, expect, it } from "vitest";
import { prioritizeNextTasks } from "./prioritize";

const item = (id: string, change: Record<string, unknown> = {}) => ({
  taskId: id.repeat(64),
  capability: "evidence.gaps",
  uncertaintyReduction: 80,
  decisionImpact: 90,
  successLikelihood: 75,
  estimatedCost: 3,
  permitted: true,
  sourceCurrent: true,
  dependenciesReady: true,
  requiresApproval: false,
  approvalGranted: false,
  ...change,
});

describe("next-best-discovery prioritization", () => {
  it("orders authorized candidates by transparent information value per cost", () => {
    const ranked = prioritizeNextTasks({ candidates: [item("a"), item("b", { estimatedCost: 6, decisionImpact: 20 })] });
    expect(ranked[0].taskId).toBe("a".repeat(64));
    expect(ranked[0]).toMatchObject({ expectedInformationValue: 54, priorityScore: 18_000, eligible: true });
    expect(ranked[0].explanation).toContain("uncertainty reduction");
  });

  it("blocks unpermitted, stale, dependency-blocked and unapproved tasks", () => {
    const ranked = prioritizeNextTasks({ candidates: [
      item("a", { permitted: false }),
      item("b", { sourceCurrent: false }),
      item("c", { dependenciesReady: false }),
      item("d", { requiresApproval: true }),
    ] });
    expect(ranked.every((task) => !task.eligible && task.priorityScore === 0)).toBe(true);
    expect(new Set(ranked.map((task) => task.blockedReason))).toEqual(new Set(["not-permitted", "source-stale", "dependency-blocked", "approval-required"]));
  });

  it("deduplicates equivalent tasks but rejects conflicting duplicate identity", () => {
    expect(prioritizeNextTasks({ candidates: [item("a"), item("a")] })).toHaveLength(1);
    expect(() => prioritizeNextTasks({ candidates: [item("a"), item("a", { estimatedCost: 10 })] })).toThrow();
    expect(() => prioritizeNextTasks({ candidates: [item("b", { successLikelihood: 101 })] })).toThrow();
  });
});
