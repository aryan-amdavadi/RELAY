import { z } from "zod";
import { capabilityId, task, type Task } from "./contracts";
import { planTasks } from "./planner";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const inputSchema = z.strictObject({
  objectiveId: z.uuid(),
  permittedCapabilities: z.array(capabilityId).max(12),
  maxTasks: z.int().min(1).max(100),
  revision: z.int().min(0).max(8),
  maxRevisions: z.int().min(0).max(8),
  currentTasks: z.array(task).max(100),
  proposedTasks: z.array(z.strictObject({ task, justificationEvidenceRefs: z.array(digest).min(1).max(32) })).max(100),
  observedEvidenceRefs: z.array(digest).max(500),
  previouslyObservedEvidenceRefs: z.array(digest).max(500),
});

export type ReplanResult = {
  status: "revised" | "no-progress" | "revision-limit" | "task-limit" | "scope-blocked" | "invalid-dependency";
  revision: number;
  tasks: Task[];
  addedTaskIds: string[];
  reason: string;
};

/** Add only new, authorized tasks justified by newly observed evidence. Existing tasks are immutable. */
export function adaptDiscoveryPlan(raw: unknown): ReplanResult {
  const input = inputSchema.parse(raw);
  const currentIds = new Map(input.currentTasks.map((item) => [item.id, item]));
  const knownEvidence = new Set(input.previouslyObservedEvidenceRefs);
  const newEvidence = [...new Set(input.observedEvidenceRefs)].filter((id) => !knownEvidence.has(id));
  const base = { revision: input.revision, tasks: input.currentTasks, addedTaskIds: [] as string[] };
  if (input.revision >= input.maxRevisions)
    return { ...base, status: "revision-limit", reason: "The authorized plan revision limit has been reached." };
  if (newEvidence.length === 0)
    return { ...base, status: "no-progress", reason: "No new evidence was observed; repeating the same investigation is not useful." };

  const permitted = new Set(input.permittedCapabilities);
  const candidates: Task[] = [];
  for (const proposal of input.proposedTasks) {
    const candidate = task.parse(proposal.task);
    if (!proposal.justificationEvidenceRefs.some((ref) => newEvidence.includes(ref)))
      return { ...base, status: "scope-blocked", reason: "A proposed task is not justified by newly observed evidence." };
    if (candidate.objectiveId !== input.objectiveId || !permitted.has(candidate.capability))
      return { ...base, status: "scope-blocked", reason: "A proposed task is outside the original objective or capability permissions." };
    const existing = currentIds.get(candidate.id);
    if (existing) {
      if (JSON.stringify(existing) !== JSON.stringify(candidate))
        return { ...base, status: "scope-blocked", reason: "A proposed task attempts to change an existing task identity." };
      continue;
    }
    candidates.push(candidate);
  }
  if (candidates.length === 0)
    return { ...base, status: "no-progress", reason: "New evidence did not justify any new permitted discovery task." };
  if (input.currentTasks.length + candidates.length > input.maxTasks)
    return { ...base, status: "task-limit", reason: "The objective task limit prevents adding the proposed tasks." };

  const combined = [...input.currentTasks, ...candidates];
  const planned = planTasks(combined);
  if (!planned.ok)
    return { ...base, status: "invalid-dependency", reason: "The proposed plan has a missing, cyclic or invalid task dependency." };
  const added = new Set(candidates.map((item) => item.id));
  return {
    status: "revised",
    revision: input.revision + 1,
    tasks: planned.tasks.map((item) => added.has(item.id) ? item : currentIds.get(item.id)!),
    addedTaskIds: candidates.map((item) => item.id).sort(),
    reason: "A new evidence reference justified additional tasks inside the original scope and remaining task budget.",
  };
}
