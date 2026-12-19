import "server-only";
import { objective } from "../../domain/discovery/contracts";
import type { SourceContext } from "../../domain/discovery/normalize";
import { confirmed } from "../matching/sources";
import { demand } from "../matching/map";
import type { Context } from "../services/access";
import { ensure } from "../services/access";
import { resource } from "../services/authorization";
import { fingerprint } from "../intelligence/dna";

export type AuthorizedDiscoveryContext = {
  tenantId: string;
  actorId: string;
  inquiryId: string;
  inquiryRevision: number;
  sourceStamp: string;
  source: SourceContext;
};

/** Resolve every identity and source pin from the locked server workspace. */
export async function resolve(c: Context, raw: unknown, now = new Date()): Promise<AuthorizedDiscoveryContext> {
  const input = objective.parse(raw);
  ensure(input.permittedSources.includes("inquiry"), 422);
  const current = await resource(c, input.inquiryId);
  ensure(current.status === "CONFIRMED", 409);
  const { intent } = await confirmed(c, input.inquiryId, current.revision, current.version, false);
  const buyer = demand(intent);
  const ceiling = intent.fields.budget.facts[0]?.money;
  const deadline = intent.fields.deadline.facts[0]?.date ?? null;
  const authorized: SourceContext = {
    inquiryId: input.inquiryId,
    revision: current.revision,
    quantity: buyer.quantity,
    unit: buyer.unit,
    deliveryBy: deadline,
    destination: buyer.destination || null,
    maxTotalPaise: ceiling?.basis === "total" ? ceiling.paise : null,
    // Additional source pins remain unavailable until a source-specific resolver validates them.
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
  ensure(now instanceof Date && Number.isFinite(now.valueOf()), 422);
  return {
    tenantId: c.org,
    actorId: c.uid,
    inquiryId: input.inquiryId,
    inquiryRevision: current.revision,
    sourceStamp: fingerprint(["discovery-source-v1", c.org, input.inquiryId, current.version, current.revision, authorized]),
    source: authorized,
  };
}
