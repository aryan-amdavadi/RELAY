import { z } from "zod";
import { objective, type Category, type Objective } from "./contracts";

const sourceContext = z.strictObject({
  inquiryId: z.uuid(),
  revision: z.int().min(1),
  quantity: z.int().min(1),
  unit: z.string().trim().min(1).max(120),
  deliveryBy: z.iso.date().nullable(),
  destination: z.string().trim().min(1).max(120).nullable(),
  maxTotalPaise: z.int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(),
  authorizedOfferId: z.uuid().nullable(),
  authorizedOfferRevision: z.int().min(1).nullable(),
  authorizedFulfillmentPlanId: z.uuid().nullable(),
  authorizedFulfillmentPlanRevision: z.int().min(1).nullable(),
  authorizedSimulationId: z.uuid().nullable(),
  authorizedSimulationRevision: z.int().min(1).nullable(),
  authorizedAlternativeId: z.uuid().nullable(),
  authorizedAlternativeRevision: z.int().min(1).nullable(),
  authorizedNegotiationId: z.uuid().nullable(),
  authorizedNegotiationRevision: z.int().min(1).nullable(),
});
export type SourceContext = z.infer<typeof sourceContext>;

export type CompletionCriterion = {
  category: Category;
  target: "compatible-supplier" | "supported-capability" | "feasible-coalition" | "capacity-evidence" | "improved-alternative" | "commercial-opportunity" | "risk-reviewed" | "material-gaps-reviewed" | "requirement-assessment";
  minimum: number;
};
export type NormalizedObjective = {
  objective: Objective;
  source: SourceContext;
  asOf: string;
  hard: { quantity: number; unit: string; deliveryBy: string | null; destination: string | null; maxTotalPaise: number | null; materials: string[]; manufacturing: string[]; certifications: string[] };
  completion: CompletionCriterion[];
  unknowns: string[];
};
export type ObjectiveIssue = {
  code: "INVALID_OBJECTIVE" | "INVALID_SOURCE_CONTEXT" | "SOURCE_MISMATCH" | "SCOPE_CONFLICT" | "INVALID_DELIVERY_WINDOW";
  field: string;
  message: string;
};
export type Normalization = { ok: true; value: NormalizedObjective } | { ok: false; issues: ObjectiveIssue[] };

const targets: Record<Category, CompletionCriterion["target"]> = {
  supplier: "compatible-supplier",
  capability: "supported-capability",
  coalition: "feasible-coalition",
  capacity: "capacity-evidence",
  alternative: "improved-alternative",
  commercial: "commercial-opportunity",
  risk: "risk-reviewed",
  "evidence-gap": "material-gaps-reviewed",
  feasibility: "requirement-assessment",
  comprehensive: "requirement-assessment",
};

function criterion(category: Category): CompletionCriterion {
  return { category, target: targets[category], minimum: 1 };
}

export function normalizeObjective(raw: unknown, rawSource: unknown, instant = new Date()): Normalization {
  const parsed = objective.safeParse(raw);
  if (!parsed.success)
    return {
      ok: false,
      issues: [{ code: "INVALID_OBJECTIVE", field: "objective", message: "Correct the structured objective fields before planning." }],
    };
  const source = sourceContext.safeParse(rawSource);
  if (!source.success)
    return {
      ok: false,
      issues: [{ code: "INVALID_SOURCE_CONTEXT", field: "source", message: "The authorized inquiry context is unavailable." }],
    };

  const normalized = parsed.data;
  const inquiry = source.data;
  const issues: ObjectiveIssue[] = [];
  const issue = (code: ObjectiveIssue["code"], field: string, message: string) => issues.push({ code, field, message });
  if (normalized.inquiryId !== inquiry.inquiryId)
    issue("SOURCE_MISMATCH", "inquiryId", "The objective does not match the authorized inquiry.");
  if (normalized.quantity !== inquiry.quantity || normalized.unit.toLowerCase() !== inquiry.unit.toLowerCase())
    issue("SCOPE_CONFLICT", "quantity", "Quantity and unit must match the confirmed inquiry scope.");
  if (normalized.deliveryBy && inquiry.deliveryBy && normalized.deliveryBy > inquiry.deliveryBy)
    issue("SCOPE_CONFLICT", "deliveryBy", "The discovery deadline cannot relax the confirmed inquiry deadline.");
  if (normalized.destination && inquiry.destination && normalized.destination.toLowerCase() !== inquiry.destination.toLowerCase())
    issue("SCOPE_CONFLICT", "destination", "Destination must match the confirmed inquiry.");
  const refs: Array<[keyof Objective, keyof Objective, keyof SourceContext, keyof SourceContext]> = [
    ["offerId", "offerRevision", "authorizedOfferId", "authorizedOfferRevision"],
    ["fulfillmentPlanId", "fulfillmentPlanRevision", "authorizedFulfillmentPlanId", "authorizedFulfillmentPlanRevision"],
    ["simulationId", "simulationRevision", "authorizedSimulationId", "authorizedSimulationRevision"],
    ["alternativeId", "alternativeRevision", "authorizedAlternativeId", "authorizedAlternativeRevision"],
    ["negotiationId", "negotiationRevision", "authorizedNegotiationId", "authorizedNegotiationRevision"],
  ];
  for (const [objectiveKey, revisionKey, sourceKey, sourceRevisionKey] of refs) {
    const requested = normalized[objectiveKey];
    const authorized = inquiry[sourceKey];
    const requestedRevision = normalized[revisionKey];
    const authorizedRevision = inquiry[sourceRevisionKey];
    if ((requested && (requested !== authorized || requestedRevision !== authorizedRevision)) || (!requested && requestedRevision))
      issue("SOURCE_MISMATCH", String(objectiveKey), "A referenced source is not authorized for this inquiry.");
  }
  if (normalized.commercial.maxTotalPaise !== null && inquiry.maxTotalPaise !== null && normalized.commercial.maxTotalPaise > inquiry.maxTotalPaise)
    issue("SCOPE_CONFLICT", "commercial.maxTotalPaise", "The discovery price limit cannot relax the confirmed commercial boundary.");
  const asOf = instant.toISOString();
  if (normalized.deliveryBy && normalized.deliveryBy < asOf.slice(0, 10))
    issue("INVALID_DELIVERY_WINDOW", "deliveryBy", "The requested delivery date is already past.");
  if (issues.length) return { ok: false, issues };

  const unknowns: string[] = [];
  if (!normalized.deliveryBy && !inquiry.deliveryBy) unknowns.push("delivery deadline");
  if (!normalized.destination && !inquiry.destination) unknowns.push("destination");
  if (normalized.commercial.maxTotalPaise === null && inquiry.maxTotalPaise === null)
    unknowns.push("commercial ceiling");
  return {
    ok: true,
    value: {
      objective: normalized,
      source: inquiry,
      asOf,
      hard: {
        quantity: inquiry.quantity,
        unit: inquiry.unit,
        deliveryBy: normalized.deliveryBy ?? inquiry.deliveryBy,
        destination: normalized.destination ?? inquiry.destination,
        maxTotalPaise: normalized.commercial.maxTotalPaise ?? inquiry.maxTotalPaise,
        materials: normalized.materials,
        manufacturing: normalized.manufacturing,
        certifications: normalized.certifications,
      },
      completion: normalized.categories.map(criterion),
      unknowns,
    },
  };
}
