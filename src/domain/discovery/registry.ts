import { z } from "zod";
import { capabilityId, type CapabilityId, type Category, type Source } from "./contracts";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const refs = z.array(digest).max(50);
const common = z.strictObject({ inquiryId: z.uuid(), inquiryRevision: z.int().min(1) });
export const supplierSearchInput = common.extend({ limit: z.int().min(1).max(100).default(20) });
const refInput = common.extend({ references: refs });
const analysisInput = common.extend({ scope: z.enum(["inquiry", "candidate", "plan", "offer"]) });
const runInput = common.extend({ sourceId: z.uuid(), sourceRevision: z.int().min(1), caseLimit: z.int().min(1).max(12).default(1) });
const output = z.strictObject({ records: z.array(z.strictObject({
  id:z.string().min(1).max(256), kind:z.string().min(1).max(64), title:z.string().min(1).max(2048),
  status:z.string().min(1).max(120), evidenceRefs:z.array(z.string().min(1).max(256)).max(100),
  attributes:z.record(z.string(),z.unknown()).optional()
})).max(500), truncated: z.boolean() });

export type ResourceCost = {
  steps: number;
  candidates: number;
  graphNodes: number;
  simulations: number;
  alternatives: number;
  negotiations: number;
};
export type CapabilityDefinition = {
  id: CapabilityId;
  version: 1;
  purpose: string;
  input: z.ZodType;
  output: typeof output;
  permissions: readonly string[];
  sources: readonly Source[];
  sideEffect: "read-only" | "pure-analysis" | "advisory-only";
  cost: ResourceCost;
  cancellation: "between-tasks";
  failure: "block-dependents";
  evidence: readonly string[];
  categories: readonly Category[];
};

function define<T extends CapabilityId>(
  id: T,
  purpose: string,
  input: z.ZodType,
  permissions: readonly string[],
  sources: readonly Source[],
  cost: ResourceCost,
  evidence: readonly string[],
  categories: readonly Category[],
  sideEffect: CapabilityDefinition["sideEffect"] = "pure-analysis",
) {
  return {
    id,
    version: 1,
    purpose,
    input,
    output,
    permissions,
    sources,
    sideEffect,
    cost,
    cancellation: "between-tasks",
    failure: "block-dependents",
    evidence,
    categories,
  } as const satisfies CapabilityDefinition;
}

export const registry = {
  "supplier.search": define(
    "supplier.search",
    "Search approved, opted-in supplier publication snapshots for the confirmed scope.",
    supplierSearchInput,
    ["supplier.read"],
    ["authorized-suppliers", "published-capabilities"],
    { steps: 1, candidates: 20, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 },
    ["published supplier snapshot", "current capability claim"],
    ["supplier", "comprehensive"],
    "read-only",
  ),
  "supplier.evaluate": define("supplier.evaluate", "Evaluate already retrieved supplier candidates against confirmed requirements.", refInput, ["supplier.read"], ["authorized-suppliers"], { steps: 1, candidates: 20, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 }, ["published claim", "requirement reference"], ["supplier", "feasibility", "comprehensive"]),
  "capability.search": define("capability.search", "Find published manufacturing claims and typed capability relationships.", supplierSearchInput, ["supplier.read"], ["published-capabilities"], { steps: 1, candidates: 20, graphNodes: 64, simulations: 0, alternatives: 0, negotiations: 0 }, ["published capability claim"], ["capability", "comprehensive"], "read-only"),
  "capacity.evaluate": define("capacity.evaluate", "Classify declared capacity evidence without inferring availability.", refInput, ["supplier.read"], ["published-capabilities"], { steps: 1, candidates: 20, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 }, ["capacity declaration", "freshness", "scope"], ["capacity", "risk", "comprehensive"]),
  "coalition.discover": define("coalition.discover", "Evaluate hypothetical multi-supplier allocations using authorized publication evidence.", supplierSearchInput, ["supplier.read"], ["authorized-suppliers", "published-capabilities", "fulfillment-plans"], { steps: 4, candidates: 50, graphNodes: 64, simulations: 0, alternatives: 0, negotiations: 0 }, ["allocation inputs", "published capability evidence", "unknowns"], ["coalition", "comprehensive"]),
  "offer.evaluate": define("offer.evaluate", "Evaluate a currently authorized offer projection against confirmed scope.", analysisInput, ["buyer.offer.read"], ["offers", "inquiry"], { steps: 1, candidates: 1, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 }, ["delivered quotation", "confirmed inquiry"], ["commercial", "feasibility", "comprehensive"]),
  "evidence.gaps": define("evidence.gaps", "Identify missing, stale or contradictory evidence for the requested decision.", analysisInput, ["buyer.inquiry.read"], ["inquiry", "authorized-suppliers", "offers", "fulfillment-plans"], { steps: 1, candidates: 100, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 }, ["evidence status", "source revision"], ["evidence-gap", "risk", "feasibility", "comprehensive"]),
  "simulation.run": define("simulation.run", "Run a finite deterministic fulfillment simulation within the parent budget.", runInput, ["buyer.simulation.read"], ["fulfillment-plans", "simulations"], { steps: 4, candidates: 0, graphNodes: 0, simulations: 1, alternatives: 0, negotiations: 0 }, ["authorized plan", "simulation result"], ["risk", "capacity", "comprehensive"]),
  "alternative.evaluate": define("alternative.evaluate", "Evaluate a bounded Alternative Finder report from an authorized current plan.", runInput, ["buyer.alternative.read"], ["fulfillment-plans", "simulations", "alternatives"], { steps: 4, candidates: 0, graphNodes: 0, simulations: 0, alternatives: 1, negotiations: 0 }, ["authorized report", "source stamp"], ["alternative", "comprehensive"]),
  "negotiation.evaluate": define("negotiation.evaluate", "Compare bounded private negotiation opportunities without sending proposals.", runInput, ["buyer.negotiation.read"], ["offers", "negotiations", "alternatives"], { steps: 4, candidates: 0, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 1 }, ["private quote", "source stamp", "buyer constraints"], ["commercial", "comprehensive"]),
  "finding.rank": define("finding.rank", "Deduplicate and rank validated findings with explicit buyer preferences.", refInput, ["discovery.compute"], ["inquiry"], { steps: 1, candidates: 100, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 }, ["finding provenance", "objective preferences"], ["supplier", "capability", "coalition", "capacity", "alternative", "commercial", "risk", "evidence-gap", "feasibility", "comprehensive"]),
  "clarification.recommend": define("clarification.recommend", "Recommend unsent clarification topics for material unresolved evidence gaps.", refInput, ["buyer.inquiry.read"], ["inquiry", "offers", "authorized-suppliers"], { steps: 1, candidates: 20, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 }, ["material evidence gap", "recipient eligibility"], ["evidence-gap", "commercial", "comprehensive"], "advisory-only"),
} satisfies Record<CapabilityId, CapabilityDefinition>;

export function getCapability(id: unknown): CapabilityDefinition | null {
  const parsed = capabilityId.safeParse(id);
  return parsed.success ? registry[parsed.data] : null;
}

export function validateCapabilityInput(id: unknown, raw: unknown) {
  const definition = getCapability(id);
  if (!definition) return { ok: false as const, reason: "unsupported-capability" as const };
  const parsed = definition.input.safeParse(raw);
  return parsed.success
    ? { ok: true as const, definition, input: parsed.data }
    : { ok: false as const, reason: "invalid-capability-input" as const };
}

export function validateCapabilityOutput(id: unknown, raw: unknown) {
  const definition = getCapability(id);
  if (!definition) return { ok: false as const, reason: "unsupported-capability" as const };
  const parsed = definition.output.safeParse(raw);
  return parsed.success
    ? { ok: true as const, definition, output: parsed.data }
    : { ok: false as const, reason: "invalid-capability-output" as const };
}
