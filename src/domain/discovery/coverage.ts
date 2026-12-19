import { z } from "zod";
import { capabilityId, taskState } from "./contracts";

const inputSchema = z.strictObject({
  requirements: z.array(z.strictObject({ id: z.string().trim().min(1).max(100), mandatory: z.boolean(), outcome: z.enum(["met", "not-met", "unknown"]) })).max(100),
  requiredCapabilities: z.array(capabilityId).max(12),
  tasks: z.array(z.strictObject({ capability: capabilityId, state: taskState })).max(100),
  searchComplete: z.boolean(),
  sourceStale: z.boolean(),
  budgetExhausted: z.boolean(),
  cancelled: z.boolean(),
});
export type Coverage = {
  satisfied: boolean;
  percentage: number;
  termination: "objective-satisfied" | "search-exhausted" | "no-useful-tasks" | "insufficient-evidence" | "policy-blocked" | "budget-exhausted" | "cancelled" | "source-stale" | "partial-failure" | "execution-failure";
  requiredCount: number;
  metCount: number;
  missingRequirements: string[];
  incompleteCapabilities: Array<z.infer<typeof capabilityId>>;
  searchComplete: boolean;
  explanation: string;
};

/** Evaluate objective completion without treating missing evidence or unrun work as success. */
export function evaluateObjectiveCoverage(raw: unknown): Coverage {
  const input = inputSchema.parse(raw);
  if (new Set(input.requirements.map((item) => item.id)).size !== input.requirements.length)
    throw new Error("Duplicate objective requirement identity");
  const mandatory = input.requirements.filter((item) => item.mandatory);
  const metCount = mandatory.filter((item) => item.outcome === "met").length;
  const missingRequirements = mandatory.filter((item) => item.outcome !== "met").map((item) => item.id).sort();
  const completed = new Set(input.tasks.filter((item) => item.state === "completed").map((item) => item.capability));
  const incompleteCapabilities = [...new Set(input.requiredCapabilities.filter((capability) => !completed.has(capability)))].sort();
  const percentage = mandatory.length === 0 ? (input.requiredCapabilities.length === 0 ? 100 : Math.floor((input.requiredCapabilities.length - incompleteCapabilities.length) * 100 / input.requiredCapabilities.length)) : Math.floor(metCount * 100 / mandatory.length);
  const failed = input.tasks.filter((item) => item.state === "failed").length;
  const completedTasks = input.tasks.filter((item) => item.state === "completed").length;
  let termination: Coverage["termination"];
  if (input.cancelled) termination = "cancelled";
  else if (input.sourceStale) termination = "source-stale";
  else if (input.budgetExhausted) termination = "budget-exhausted";
  else if (input.tasks.length > 0 && input.tasks.every((item) => item.state === "skipped-policy" || item.state === "blocked")) termination = "policy-blocked";
  else if (failed > 0 && completedTasks === 0) termination = "execution-failure";
  else if (failed > 0) termination = "partial-failure";
  else if (missingRequirements.some((id) => mandatory.find((item) => item.id === id)?.outcome === "unknown")) termination = "insufficient-evidence";
  else if (mandatory.length > 0 && missingRequirements.length > 0) termination = input.searchComplete ? "search-exhausted" : "insufficient-evidence";
  else if (incompleteCapabilities.length > 0 || input.tasks.some((item) => !["completed", "failed", "skipped-policy", "blocked", "cancelled", "budget-exhausted"].includes(item.state))) termination = "no-useful-tasks";
  else if (input.searchComplete) termination = "objective-satisfied";
  else termination = "no-useful-tasks";
  const satisfied = termination === "objective-satisfied" && missingRequirements.length === 0 && incompleteCapabilities.length === 0;
  const explanation = satisfied
    ? "All mandatory requirements are supported, required capabilities completed, and the authorized search is complete."
    : termination === "insufficient-evidence"
      ? "At least one mandatory requirement remains unknown; feasibility cannot be confirmed."
      : termination === "search-exhausted"
        ? "The authorized search is complete, but at least one mandatory requirement was not met."
        : termination === "no-useful-tasks"
          ? "No eligible additional task can improve coverage within the current scope."
          : "The run stopped before all objective completion conditions were satisfied: " + termination + ".";
  return { satisfied, percentage, termination, requiredCount: mandatory.length, metCount, missingRequirements, incompleteCapabilities, searchComplete: input.searchComplete, explanation };
}
