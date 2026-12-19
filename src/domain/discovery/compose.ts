import { z } from "zod";
import { digest as negotiationDigest } from "../negotiation/contracts";

const engineResult = z.strictObject({
  engine: z.enum(["simulation", "alternatives", "negotiation"]),
  sourceId: z.uuid(),
  sourceRevision: z.int().min(1),
  cancelled: z.boolean(),
  assumptions: z.array(z.strictObject({
    key: z.string().trim().min(1).max(80).regex(/^[a-z0-9][a-z0-9._:-]*$/i),
    claimDigest: negotiationDigest,
    verdict: z.enum(["supports", "contradicts", "unknown"]),
    evidenceRefs: z.array(negotiationDigest).max(32),
  })).max(100),
  findings: z.array(z.strictObject({
    id: negotiationDigest,
    category: z.enum(["operational-risk", "alternative", "commercial", "evidence-gap"]),
    status: z.enum(["feasible", "conditional", "infeasible", "insufficient-evidence"]),
    evidenceRefs: z.array(negotiationDigest).max(32),
  })).max(100),
});
const inputSchema = z.strictObject({
  engines: z.array(engineResult).min(1).max(3),
  requireAllEngines: z.boolean(),
});

export type ComposedDiscovery = {
  status: "consistent" | "contradictory" | "partial" | "cancelled";
  engines: Array<{ engine: "simulation" | "alternatives" | "negotiation"; sourceRevision: number }>;
  assumptions: Array<{ key: string; state: "supported" | "contradicted" | "conflicting" | "unknown"; evidenceRefs: string[] }>;
  findings: Array<{ id: string; category: string; status: string; evidenceRefs: string[] }>;
  conflicts: string[];
  missingEngines: Array<"simulation" | "alternatives" | "negotiation">;
  explanation: string;
};

/** Combine only typed, revision-pinned engine projections; never overwrite disagreement with a composite winner. */
export function composeIntelligence(raw: unknown): ComposedDiscovery {
  const input = inputSchema.parse(raw);
  const seen = new Set<string>();
  for (const engine of input.engines) {
    if (seen.has(engine.engine)) throw new Error("Duplicate intelligence engine result");
    seen.add(engine.engine);
  }
  const missingEngines = (["simulation", "alternatives", "negotiation"] as const).filter((engine) => !seen.has(engine));
  const cancelled = input.engines.some((engine) => engine.cancelled);
  const assumptions = new Map<string, typeof input.engines[number]["assumptions"]>();
  for (const engine of input.engines) for (const assumption of engine.assumptions) {
    const group = assumptions.get(assumption.key) ?? [];
    group.push(assumption);
    assumptions.set(assumption.key, group);
  }
  const conflicts: string[] = [];
  const mergedAssumptions = [...assumptions.entries()].map(([key, rows]) => {
    const strong = rows.filter((row) => row.verdict !== "unknown");
    const conclusions = new Set(strong.map((row) => JSON.stringify([row.claimDigest, row.verdict])));
    const state: "supported" | "contradicted" | "conflicting" | "unknown" = conclusions.size > 1
      ? "conflicting"
      : strong.length === 0
        ? "unknown"
        : strong[0].verdict === "supports" ? "supported" : "contradicted";
    if (state === "conflicting") conflicts.push(key);
    return { key, state, evidenceRefs: [...new Set(rows.flatMap((row) => row.evidenceRefs))].sort().slice(0, 64) };
  }).sort((a, b) => a.key.localeCompare(b.key));
  const dedupedFindings = new Map<string, ComposedDiscovery["findings"][number]>();
  for (const engine of input.engines) for (const finding of engine.findings) {
    const prior = dedupedFindings.get(finding.id);
    const evidenceRefs = [...new Set([...(prior?.evidenceRefs ?? []), ...finding.evidenceRefs])].sort().slice(0, 64);
    const status = prior && prior.status !== finding.status ? "insufficient-evidence" : finding.status;
    dedupedFindings.set(finding.id, { id: finding.id, category: finding.category, status, evidenceRefs });
  }
  const status: ComposedDiscovery["status"] = cancelled
    ? "cancelled"
    : conflicts.length > 0 ? "contradictory"
      : input.requireAllEngines && missingEngines.length > 0 ? "partial"
        : "consistent";
  const explanation = status === "cancelled"
    ? "At least one nested engine was cancelled; its partial output must not be treated as complete."
    : status === "contradictory"
      ? "Engines disagree on one or more assumptions. Conflicts are preserved for buyer review."
      : status === "partial"
        ? "One or more required engines did not produce a result; coverage is incomplete."
        : "Engine results were composed without changing source records; missing evidence remains unknown.";
  return {
    status,
    engines: input.engines.map(({ engine, sourceRevision }) => ({ engine, sourceRevision })).sort((a, b) => a.engine.localeCompare(b.engine)),
    assumptions: mergedAssumptions,
    findings: [...dedupedFindings.values()].sort((a, b) => a.id.localeCompare(b.id)),
    conflicts: conflicts.sort(),
    missingEngines,
    explanation,
  };
}
