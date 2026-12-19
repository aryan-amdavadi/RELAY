import { z } from "zod";
import { execute } from "../simulation/run";
import { controls, model } from "../simulation/model";

const inputSchema = z.strictObject({
  expectedSource: z.strictObject({ id: z.uuid(), revision: z.int().min(1) }),
  resolvedSource: z.strictObject({ id: z.uuid(), revision: z.int().min(1) }),
  model: z.unknown(),
  scenarios: z.array(z.unknown()).min(1).max(12),
  controls: z.unknown().optional(),
  budget: z.strictObject({ maxSimulations: z.int().min(0).max(12), usedSimulations: z.int().min(0).max(12) }),
});

export type SimulationDiscovery = {
  status: "completed" | "source-stale" | "budget-exhausted" | "invalid" | "cancelled";
  sourceRevision: number;
  simulationsUsed: number;
  results: Array<{ scenario: number; result: ReturnType<typeof execute> }>;
  summary: string;
};

/** Run the existing deterministic Phase 10 engine against a server-resolved, explicitly pinned plan. */
export function discoverSimulation(raw: unknown, stop: () => boolean = () => false): SimulationDiscovery {
  const input = inputSchema.parse(raw);
  const empty = { sourceRevision: input.resolvedSource.revision, simulationsUsed: 0, results: [] as SimulationDiscovery["results"] };
  if (input.expectedSource.id !== input.resolvedSource.id || input.expectedSource.revision !== input.resolvedSource.revision)
    return { ...empty, status: "source-stale", summary: "The pinned fulfillment plan is no longer current." };
  const remaining = input.budget.maxSimulations - input.budget.usedSimulations;
  if (remaining <= 0 || input.scenarios.length > remaining)
    return { ...empty, status: "budget-exhausted", summary: "The parent discovery budget does not permit these simulation runs." };
  const parsedModel = model.safeParse(input.model);
  const parsedControls = controls.safeParse(input.controls ?? {});
  if (!parsedModel.success || !parsedControls.success)
    return { ...empty, status: "invalid", summary: "The authorized simulation inputs failed validation." };

  const results: SimulationDiscovery["results"] = [];
  for (const [index, scenario] of input.scenarios.entries()) {
    if (stop()) return { ...empty, status: "cancelled", summary: "Simulation discovery was cancelled; partial results were discarded." };
    const result = execute(parsedModel.data, scenario, parsedControls.data, stop);
    if (result.status === "CANCELLED")
      return { ...empty, status: "cancelled", summary: "Simulation discovery was cancelled; partial results were discarded." };
    if (result.status === "INVALID")
      return { ...empty, status: "invalid", summary: "A simulation scenario failed engine validation." };
    results.push({ scenario: index, result });
  }
  return {
    status: "completed",
    sourceRevision: input.resolvedSource.revision,
    simulationsUsed: results.length,
    results,
    summary: "Results are deterministic, bounded and hypothetical; they do not reserve supplier capacity or alter the source plan.",
  };
}
