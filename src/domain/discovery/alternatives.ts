import { z } from "zod";
import { find } from "../alternatives/find";
import { graph, option, units } from "../coalition/model";
import { scenario } from "../simulation/model";
import { settings, type Study } from "../alternatives/contracts";

const studySchema = z.strictObject({
  graph,
  parts: z.array(z.strictObject({ candidate: option, count: units })).max(1000),
  options: z.array(option).max(1000),
  day: z.iso.date(),
  zone: z.string().min(1).max(64),
  scope: z.string().min(1).max(120),
  asOf: z.iso.datetime({ offset: true }),
  stamp: z.string().min(1).max(200),
  cases: z.array(scenario).max(100),
  truncated: z.boolean(),
});
const inputSchema = z.strictObject({
  expectedSource: z.strictObject({ id: z.uuid(), revision: z.int().min(1) }),
  resolvedSource: z.strictObject({ id: z.uuid(), revision: z.int().min(1) }),
  study: studySchema,
  settings: z.unknown(),
  budget: z.strictObject({ maxEvaluations: z.int().min(0).max(32), usedEvaluations: z.int().min(0).max(32) }),
});
export type AlternativeDiscovery = {
  status: "completed" | "source-stale" | "budget-exhausted" | "invalid" | "cancelled";
  sourceRevision: number;
  evaluationsUsed: number;
  report: ReturnType<typeof find>["report"] | null;
  summary: string;
};

/** Invoke the existing Phase 11 bounded finder over an authorized, revision-pinned study. */
export function discoverAlternatives(
  raw: unknown,
  hash: (value: unknown) => string,
  stop: () => boolean = () => false,
): AlternativeDiscovery {
  const parsedInput = inputSchema.safeParse(raw);
  if (!parsedInput.success)
    return { status: "invalid", sourceRevision: 0, evaluationsUsed: 0, report: null, summary: "Alternative discovery input failed validation." };
  const input = parsedInput.data;
  const empty = { sourceRevision: input.resolvedSource.revision, evaluationsUsed: 0, report: null };
  if (input.expectedSource.id !== input.resolvedSource.id || input.expectedSource.revision !== input.resolvedSource.revision)
    return { ...empty, status: "source-stale", summary: "The pinned alternative source is no longer current." };
  const remaining = input.budget.maxEvaluations - input.budget.usedEvaluations;
  if (remaining <= 0) return { ...empty, status: "budget-exhausted", summary: "No parent alternative-evaluation budget remains." };
  const parsedSettings = settings.safeParse(input.settings);
  if (!parsedSettings.success) return { ...empty, status: "invalid", summary: "Alternative evaluation settings are invalid." };
  const bounded = settings.parse({ ...parsedSettings.data, budget: Math.min(parsedSettings.data.budget, remaining) });
  const study = studySchema.parse(input.study) as Study;
  let result: ReturnType<typeof find>;
  try {
    result = find(study, bounded, hash, stop);
  } catch {
    return { ...empty, status: "invalid", summary: "The existing alternative engine rejected the bounded study." };
  }
  const used = result.report.scope.evaluated;
  if (used > remaining) return { ...empty, status: "budget-exhausted", summary: "The alternative engine exceeded the parent evaluation allowance; results were discarded." };
  if (result.report.scope.termination === "CANCELLED")
    return { ...empty, status: "cancelled", summary: "Alternative discovery was cancelled; partial results were discarded." };
  return {
    status: "completed",
    sourceRevision: input.resolvedSource.revision,
    evaluationsUsed: used,
    report: result.report,
    summary: "Alternatives are evaluated against the pinned study; only feasible options are ranked and source plans remain unchanged.",
  };
}
