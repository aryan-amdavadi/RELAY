import { z } from "zod";
import { capabilityId } from "./contracts";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const findingSchema = z.strictObject({
  id: digest,
  objectiveId: z.uuid(),
  capability: capabilityId,
  category: z.enum(["supplier", "capability", "capacity", "coalition", "commercial", "operational-risk", "alternative", "evidence-gap", "feasibility"]),
  subjectDigest: digest.nullable(),
  claimKey: z.string().trim().min(1).max(100).regex(/^[a-z0-9][a-z0-9._:-]*$/i),
  status: z.enum(["supported", "provisional", "conditional", "infeasible", "unknown", "contradicted", "conflicting"]),
  severity: z.enum(["blocking", "material", "advisory"]),
  evidenceRefs: z.array(digest).max(64),
  explanationCode: z.enum(["confirmed-evidence", "self-declared-evidence", "missing-evidence", "stale-evidence", "conflicting-evidence", "constraint-failed", "conditional-opportunity"]),
});
const inputSchema = z.strictObject({ objectiveId: z.uuid(), findings: z.array(findingSchema).max(500) });
export type ClassifiedFinding = {
  id: string;
  objectiveId: string;
  capability: z.infer<typeof capabilityId>;
  category: z.infer<typeof findingSchema>["category"];
  subjectDigest: string | null;
  claimKey: string;
  status: z.infer<typeof findingSchema>["status"] | "conflicting";
  severity: z.infer<typeof findingSchema>["severity"];
  evidenceRefs: string[];
  explanationCodes: string[];
  variants: Array<{ status: z.infer<typeof findingSchema>["status"]; evidenceRefs: string[] }>;
};

/** Canonicalize equivalent findings without erasing disagreement or unsupported evidence. */
export function classifyFindings(raw: unknown, hash: (canonical: string) => string): ClassifiedFinding[] {
  const input = inputSchema.parse(raw);
  const groups = new Map<string, z.infer<typeof findingSchema>[]>();
  for (const finding of input.findings) {
    if (finding.objectiveId !== input.objectiveId) throw new Error("Finding belongs to another discovery objective");
    const key = JSON.stringify([finding.objectiveId, finding.category, finding.subjectDigest, finding.claimKey]);
    const prior = groups.get(key) ?? [];
    prior.push(finding);
    groups.set(key, prior);
  }
  return [...groups.entries()].map(([key, rows]) => {
    const variants = new Map<string, Set<string>>();
    for (const row of rows) {
      const refs = variants.get(row.status) ?? new Set<string>();
      for (const ref of row.evidenceRefs) refs.add(ref);
      variants.set(row.status, refs);
    }
    const statuses = [...variants.keys()].sort();
    const assertedStatuses = statuses.filter((status) => status !== "unknown");
    const identity = hash(JSON.stringify(["discovery-finding-v1", key]));
    if (!/^[a-f0-9]{64}$/.test(identity)) throw new Error("Invalid classified finding identity");
    return {
      id: identity,
      objectiveId: input.objectiveId,
      capability: rows.map((row) => row.capability).sort()[0]!,
      category: rows[0].category,
      subjectDigest: rows[0].subjectDigest,
      claimKey: rows[0].claimKey,
      status: assertedStatuses.length > 1 ? "conflicting" as const : (assertedStatuses[0] ?? "unknown") as ClassifiedFinding["status"],
      severity: (rows.some((row) => row.severity === "blocking") ? "blocking" : rows.some((row) => row.severity === "material") ? "material" : "advisory") as ClassifiedFinding["severity"],
      evidenceRefs: [...new Set(rows.flatMap((row) => row.evidenceRefs))].sort().slice(0, 64),
      explanationCodes: [...new Set(rows.map((row) => row.explanationCode))].sort(),
      variants: statuses.map((status) => ({ status: status as z.infer<typeof findingSchema>["status"], evidenceRefs: [...(variants.get(status) ?? [])].sort() })),
    };
  }).sort((a, b) => ({ blocking: 0, material: 1, advisory: 2 }[a.severity] - { blocking: 0, material: 1, advisory: 2 }[b.severity]) || a.id.localeCompare(b.id));
}
