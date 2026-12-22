import { z } from "zod";
import { capabilityId } from "./contracts";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const ref = z.string().trim().min(1).max(160);
const inputSchema = z.strictObject({
  objectiveId: z.uuid(),
  requiredFacts: z.array(z.strictObject({ field: ref, mandatory: z.boolean(), known: z.boolean(), sourceRef: ref.nullable() })).max(100),
  candidateChecks: z.array(z.strictObject({ supplierRef: digest, dimension: ref, mandatory: z.boolean(), verdict: z.enum(["PASS", "FAIL", "UNKNOWN"]), reason: ref, evidenceRef: ref })).max(500),
  evidence: z.array(z.strictObject({ id: digest, field: ref, support: z.enum(["SELF_DECLARED", "DOCUMENT_SUPPORTED", "INDEPENDENTLY_VERIFIED", "HISTORICAL_FULFILLMENT", "DISPUTED", "UNKNOWN"]), freshness: z.enum(["CURRENT", "EXPIRED", "FUTURE", "UNKNOWN"]), sourceRef: ref })).max(500),
  retrievalTruncated: z.boolean(),
  permittedCapabilities: z.array(capabilityId).max(12),
});
export type Gap = {
  id: string;
  field: string;
  kind: "missing" | "unknown" | "stale" | "contradictory" | "retrieval-incomplete";
  severity: "blocking" | "material" | "advisory";
  reason: string;
  evidenceRefs: string[];
  affectedCandidates?: string[];
  nextCapability: z.infer<typeof capabilityId> | null;
  requiresApproval: boolean;
};
export type Hash = (canonical: string) => string;

export function analyzeEvidenceGaps(raw: unknown, hash: Hash): Gap[] {
  const input = inputSchema.parse(raw);
  const candidates: Omit<Gap, "id">[] = [];
  const permits = (capability: z.infer<typeof capabilityId>) => input.permittedCapabilities.includes(capability);
  for (const fact of input.requiredFacts) {
    if (!fact.known) candidates.push({
      field: fact.field,
      kind: "unknown",
      severity: fact.mandatory ? "blocking" : "advisory",
      reason: "A required source fact is unknown; feasibility remains unconfirmed.",
      evidenceRefs: fact.sourceRef ? [fact.sourceRef] : [],
      nextCapability: permits("evidence.gaps") ? "evidence.gaps" : null,
      requiresApproval: false,
    });
  }
  const excluded = new Set(input.candidateChecks.filter(check=>check.mandatory&&check.verdict==="FAIL").map(check=>check.supplierRef));
  const grouped = new Map<string, typeof input.candidateChecks>();
  for (const check of input.candidateChecks) {
    if (!check.mandatory || check.verdict !== "UNKNOWN" || excluded.has(check.supplierRef)) continue;
    const prior = grouped.get(check.dimension) ?? [];
    prior.push(check);
    grouped.set(check.dimension, prior);
  }
  for (const [dimension, checks] of grouped) {
    candidates.push({
      field: dimension,
      kind: "unknown",
      severity: "material",
      reason: checks[0].reason,
      affectedCandidates:[...new Set(checks.map(c=>c.supplierRef))].sort().slice(0,100),
      evidenceRefs: [...new Set(checks.map((check) => check.evidenceRef))].slice(0, 32),
      nextCapability: permits("clarification.recommend") ? "clarification.recommend" : null,
      requiresApproval: permits("clarification.recommend"),
    });
  }
  const old = input.evidence.filter((item) => item.freshness === "EXPIRED" || item.freshness === "FUTURE" || item.freshness === "UNKNOWN" || item.support === "DISPUTED");
  for (const item of old) {
    candidates.push({
      field: item.field,
      kind: item.support === "DISPUTED" ? "contradictory" : item.freshness === "EXPIRED" ? "stale" : "unknown",
      severity: "material",
      reason: item.support === "DISPUTED" ? "Source evidence is disputed." : item.freshness === "EXPIRED" ? "Source evidence has expired." : "Source evidence does not establish a current fact.",
      evidenceRefs: [item.sourceRef],
      nextCapability: permits("evidence.gaps") ? "evidence.gaps" : null,
      requiresApproval: false,
    });
  }
  if (input.retrievalTruncated) candidates.push({
    field: "supplier search coverage",
    kind: "retrieval-incomplete",
    severity: "material",
    reason: "The authorized candidate source returned a truncated result set.",
    evidenceRefs: [],
    nextCapability: permits("supplier.search") ? "supplier.search" : null,
    requiresApproval: false,
  });
  const unique = new Map<string, Gap>();
  for (const gap of candidates) {
    const key = JSON.stringify([gap.field, gap.kind, gap.reason, gap.evidenceRefs]);
    if (unique.has(key)) continue;
    const id = hash(JSON.stringify([input.objectiveId, key]));
    if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Invalid evidence gap identity");
    unique.set(key, { ...gap, id });
  }
  return [...unique.values()].sort((a, b) =>
    ({ blocking: 0, material: 1, advisory: 2 }[a.severity] - { blocking: 0, material: 1, advisory: 2 }[b.severity]) ||
    (b.affectedCandidates?.length??0)-(a.affectedCandidates?.length??0) || a.field.localeCompare(b.field) || a.id.localeCompare(b.id),
  );
}
