import { z } from "zod";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const ref = z.string().trim().min(1).max(160);
const inputSchema = z.strictObject({
  objectiveId: z.uuid(),
  quantity: z.int().positive().max(1_000_000),
  candidates: z.array(z.strictObject({
    id: digest,
    name: z.string().trim().min(1).max(120),
    outcome: z.enum(["COMPATIBLE", "NEEDS_CONFIRMATION", "CONFLICT"]),
    evidenceRefs: z.array(ref).min(1).max(32),
    checks: z.array(z.strictObject({ dimension: ref, mandatory: z.boolean(), verdict: z.enum(["PASS", "FAIL", "UNKNOWN"]), reason: ref })).max(100),
  })).max(100),
  coalitions: z.array(z.strictObject({ id: digest, status: z.enum(["HYPOTHETICAL_ELIGIBLE", "UNRESOLVED", "CONFLICT"]), evidenceRefs: z.array(ref).min(1).max(32), issues: z.array(ref).max(32) })).max(50),
  simulations: z.array(z.strictObject({ id: digest, risk: z.enum(["LOW", "MODERATE", "HIGH", "UNKNOWN"]), evidenceRefs: z.array(ref).min(1).max(32), description: ref })).max(12),
  commercialIssues: z.array(z.strictObject({ id: digest, kind: z.enum(["unpriced-charge", "scope-mismatch", "expired", "conditional-term", "cash-exposure"]), amountPaise: z.int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(), confirmed: z.boolean(), evidenceRefs: z.array(ref).min(1).max(32) })).max(100),
});
export type Opportunity = {
  id: string;
  kind: "supplier-fit" | "supplier-evidence-gap" | "hypothetical-coalition" | "coalition-evidence-gap" | "fulfillment-risk" | "commercial-review";
  title: string;
  status: "technical-fit-only" | "needs-confirmation" | "hypothetical" | "risk-signal" | "commercial-review";
  evidenceRefs: string[];
  relatedIds: string[];
  unresolved: string[];
  amountPaise: number | null;
  nonbinding: true;
};
export type Hash = (canonical: string) => string;

export function discoverOpportunities(raw: unknown, hash: Hash): Opportunity[] {
  const input = inputSchema.parse(raw);
  const opportunities: Opportunity[] = [];
  const add = (item: Omit<Opportunity, "id" | "nonbinding">) => {
    const id = hash(JSON.stringify([input.objectiveId, item.kind, [...item.relatedIds].sort(), [...item.evidenceRefs].sort()]));
    if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Invalid opportunity identity");
    opportunities.push({ ...item, id, nonbinding: true });
  };
  for (const candidate of input.candidates) {
    const unknowns = candidate.checks.filter((check) => check.mandatory && check.verdict === "UNKNOWN").map((check) => check.dimension);
    if (candidate.outcome === "COMPATIBLE") {
      add({
        kind: "supplier-fit",
        title: candidate.name + " has a published claim compatible with the confirmed requirements.",
        status: "technical-fit-only",
        evidenceRefs: candidate.evidenceRefs,
        relatedIds: [candidate.id],
        unresolved: ["Supplier capacity, delivered quotation and acceptance remain separate evidence."],
        amountPaise: null,
      });
    } else if (candidate.outcome === "NEEDS_CONFIRMATION" && unknowns.length) {
      add({
        kind: "supplier-evidence-gap",
        title: "Resolve " + unknowns.slice(0, 3).join(", ") + " for " + candidate.name + ".",
        status: "needs-confirmation",
        evidenceRefs: candidate.evidenceRefs,
        relatedIds: [candidate.id],
        unresolved: unknowns,
        amountPaise: null,
      });
    }
  }
  for (const coalition of input.coalitions) {
    if (coalition.status === "CONFLICT") continue;
    add({
      kind: coalition.status === "HYPOTHETICAL_ELIGIBLE" ? "hypothetical-coalition" : "coalition-evidence-gap",
      title: coalition.status === "HYPOTHETICAL_ELIGIBLE" ? "Review a hypothetical multi-supplier allocation." : "Resolve evidence gaps in a hypothetical allocation.",
      status: coalition.status === "HYPOTHETICAL_ELIGIBLE" ? "hypothetical" : "needs-confirmation",
      evidenceRefs: coalition.evidenceRefs,
      relatedIds: [coalition.id],
      unresolved: coalition.issues,
      amountPaise: null,
    });
  }
  for (const simulation of input.simulations) {
    if (simulation.risk === "LOW") continue;
    add({
      kind: "fulfillment-risk",
      title: simulation.description,
      status: "risk-signal",
      evidenceRefs: simulation.evidenceRefs,
      relatedIds: [simulation.id],
      unresolved: simulation.risk === "UNKNOWN" ? ["Simulation evidence does not establish this risk level."] : [],
      amountPaise: null,
    });
  }
  for (const issue of input.commercialIssues) {
    add({
      kind: "commercial-review",
      title: "Review an explicitly reported commercial issue: " + issue.kind + ".",
      status: "commercial-review",
      evidenceRefs: issue.evidenceRefs,
      relatedIds: [issue.id],
      unresolved: issue.confirmed ? [] : ["This issue is unconfirmed; no savings or exposure are inferred."],
      amountPaise: issue.confirmed ? issue.amountPaise : null,
    });
  }
  return opportunities;
}
