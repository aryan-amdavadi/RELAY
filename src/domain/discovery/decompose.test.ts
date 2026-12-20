import { describe, expect, it } from "vitest";
import { normalizeObjective } from "./normalize";
import { objective } from "./contracts";
import { decompose } from "./decompose";

const base = objective.parse({
  id: "018f5c4a-4a1b-7c21-90ab-8b83afbd2201",
  revision: 1,
  inquiryId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2202",
  categories: ["supplier"],
  quantity: 10_000,
  unit: "pieces",
  permittedSources: ["inquiry", "authorized-suppliers", "published-capabilities", "offers", "fulfillment-plans", "simulations", "alternatives", "negotiations"],
  permittedCapabilities: ["supplier.search", "supplier.evaluate", "capability.search", "evidence.gaps", "finding.rank", "coalition.discover", "alternative.evaluate", "negotiation.evaluate", "offer.evaluate", "clarification.recommend", "simulation.run", "capacity.evaluate"],
  budget: { maxSimulations: 2, maxAlternativeEvaluations: 2, maxNegotiationEvaluations: 2 },
});
const source = {
  inquiryId: base.inquiryId,
  revision: 4,
  quantity: 10_000,
  unit: "pieces",
  deliveryBy: "2027-01-30",
  destination: "Pune",
  maxTotalPaise: 900_000,
  authorizedOfferId: null,
  authorizedOfferRevision: null,
  authorizedFulfillmentPlanId: null,
  authorizedFulfillmentPlanRevision: null,
  authorizedSimulationId: null,
  authorizedSimulationRevision: null,
  authorizedAlternativeId: null,
  authorizedAlternativeRevision: null,
  authorizedNegotiationId: null,
  authorizedNegotiationRevision: null,
};
const normalized = normalizeObjective(base, source, new Date("2026-12-16T00:00:00Z"));
if (!normalized.ok) throw new Error("Invalid discovery decomposition fixture");
const hash = (value: string) => value.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0).toString(16).padStart(64, "0").slice(-64);

describe("deterministic discovery goal decomposition", () => {
  it("generates category-specific supplier and capability workflows", () => {
    const supplier = decompose(normalized.value, hash);
    expect(supplier.tasks.map((x) => x.capability)).toEqual(["supplier.search", "supplier.evaluate", "evidence.gaps", "finding.rank"]);
    expect(supplier.tasks[1].dependencies).toEqual([supplier.tasks[0].id]);
    const capabilityGoal = normalizeObjective({ ...base, categories: ["capability"] }, source, new Date("2026-12-16T00:00:00Z"));
    if (!capabilityGoal.ok) throw new Error("Invalid capability fixture");
    expect(decompose(capabilityGoal.value, hash).tasks.map((x) => x.capability)).toEqual(["capability.search", "evidence.gaps", "finding.rank"]);
  });

  it("builds a full plan with registered capacity input and bounded retrieval", () => {
    const plan = decompose({...normalized.value, objective: {...base, permittedSources:[...base.permittedSources,"coalitions"], categories:["comprehensive"]}}, hash);
    expect(plan.tasks.find(t=>t.capability==="capacity.evaluate")?.input.references).toEqual([]);
    expect(plan.tasks.find(t=>t.capability==="supplier.search")?.input.limit).toBe(20);
    const denied = decompose({...normalized.value,objective:{...base,categories:["coalition"]}},hash);
    expect(denied.omissions).toContainEqual({capability:"coalition.discover",reason:"source-not-permitted"});
    const gaps = plan.tasks.find(t=>t.capability==="evidence.gaps");
    expect(gaps?.dependencies).toContain(plan.tasks.find(t=>t.capability==="coalition.discover")?.id);
  });

  it("only proposes capabilities with source and objective grants", () => {
    const restricted = normalizeObjective({ ...base, categories: ["capability"], permittedCapabilities: ["capability.search"], permittedSources: ["inquiry"] }, source, new Date("2026-12-16T00:00:00Z"));
    if (!restricted.ok) throw new Error("Invalid restricted fixture");
    const plan = decompose(restricted.value, hash);
    expect(plan.tasks).toHaveLength(0);
    expect(plan.omissions).toContainEqual({ capability: "capability.search", reason: "source-not-permitted" });
  });

  it("does not invent optional intelligence source pins or exceed nested budgets", () => {
    const alternatives = normalizeObjective({ ...base, categories: ["alternative"] }, source, new Date("2026-12-16T00:00:00Z"));
    if (!alternatives.ok) throw new Error("Invalid alternative fixture");
    const plan = decompose(alternatives.value, hash);
    expect(plan.tasks.map((x) => x.capability)).toEqual(["evidence.gaps", "finding.rank"]);
    expect(plan.omissions).toContainEqual({ capability: "alternative.evaluate", reason: "missing-source-pin" });
    const limited = normalizeObjective({ ...base, categories: ["comprehensive"], budget: { maxTasks: 2 } }, source, new Date("2026-12-16T00:00:00Z"));
    if (!limited.ok) throw new Error("Invalid budget fixture");
    expect(decompose(limited.value, hash).tasks).toHaveLength(2);
  });
});
