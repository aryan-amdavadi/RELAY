import "server-only";
import { createHash } from "node:crypto";
import { objective } from "../../domain/discovery/contracts";
import { supplierSearchInput } from "../../domain/discovery/registry";
import { normalizeObjective } from "../../domain/discovery/normalize";
import { confirmed } from "../matching/sources";
import { demand } from "../matching/map";
import type { Context } from "../services/access";
import { ensure } from "../services/access";
import { resource } from "../services/authorization";
import { discover } from "../services/discovery";

function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

async function current(c: Context, raw: unknown) {
  const goal = objective.parse(raw);
  const resolved = await resource(c, goal.inquiryId);
  ensure(resolved.status === "CONFIRMED", 409);
  const { intent } = await confirmed(c, goal.inquiryId, resolved.revision, resolved.version, false);
  const source = {
    inquiryId: goal.inquiryId,
    revision: resolved.revision,
    quantity: demand(intent).quantity,
    unit: demand(intent).unit,
    deliveryBy: intent.fields.deadline.facts[0]?.date ?? null,
    destination: demand(intent).destination || null,
    maxTotalPaise: intent.fields.budget.facts[0]?.money?.basis === "total" ? intent.fields.budget.facts[0].money.paise : null,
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
  const normalized = normalizeObjective(goal, source);
  ensure(normalized.ok, 409);
  return { goal, intent, buyer: demand(intent), revision: resolved.revision };
}

/** Read only approved, opted-in supplier projections through the existing bounded discovery query. */
export async function searchAuthorizedSuppliers(c: Context, rawObjective: unknown, rawInput: unknown) {
  const { goal, intent, buyer, revision } = await current(c, rawObjective);
  ensure(goal.permittedSources.includes("authorized-suppliers"), 403);
  const parsed = supplierSearchInput.safeParse(rawInput);
  ensure(parsed.success && parsed.data.inquiryId === goal.inquiryId && parsed.data.inquiryRevision === revision, 409);
  const fields = intent.fields;
  const query = {
    name: "",
    process: fields.production.value,
    category: fields.category.value,
    material: buyer.material ?? "",
    product: buyer.product,
    region: buyer.destination,
    customization: fields.customization.value,
    quantity: buyer.quantity,
    unit: buyer.unit,
    support: "SUPPORTED",
    evidence: "",
    availability: "",
    freshness: "CURRENT",
    page: 1,
  };
  const found = await discover(c, query);
  const records = found.results.flatMap((supplier) => {
    const matchingClaims = supplier.claims.filter((claim) => claim.support === "SUPPORTED").slice(0, 16);
    if (!matchingClaims.length) return [];
    const source = digest(["approved-published-supplier", supplier.name, supplier.revision, matchingClaims]);
    return [{
      id: source,
      kind: "supplier",
      title: supplier.name,
      status: "candidate",
      evidenceRefs: ["published-snapshot:" + source],
      attributes: matchingClaims.map((claim) => ({
        process: claim.process,
        category: claim.category,
        products: claim.products.slice(0, 12),
        materials: claim.materials.slice(0, 12),
        unit: claim.unit,
        minimum: claim.min,
        maximum: claim.max,
        support: claim.support,
        execution: claim.execution,
        observed: claim.observed,
        expiry: claim.expiry,
        availability: claim.availability,
      })),
    }];
  });
  return { records: records.slice(0, parsed.data.limit), truncated: found.more || records.length > parsed.data.limit };
}

/** Read only buyer-confirmed structured facts; omit source prose and evidence text. */
export async function readConfirmedInquiry(c: Context, rawObjective: unknown) {
  const { goal, intent, revision } = await current(c, rawObjective);
  ensure(goal.permittedSources.includes("inquiry"), 403);
  const records = Object.values(intent.fields).flatMap((field) =>
    field.facts
      .filter((fact) => fact.priority === "mandatory" || fact.priority === "preferred")
      .map((fact) => ({
        id: digest([goal.inquiryId, revision, fact.field, fact.value, fact.priority]),
        kind: "requirement",
        title: fact.field,
        status: fact.priority,
        evidenceRefs: ["confirmed-inquiry:" + revision],
        attributes: { value: fact.value, unit: fact.unit, operator: fact.operator, method: fact.method },
      })),
  );
  return { records: records.slice(0, 100), truncated: records.length > 100 };
}
