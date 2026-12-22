import "server-only";
import { createHash } from "node:crypto";
import { objective } from "../../domain/discovery/contracts";
import { supplierSearchInput } from "../../domain/discovery/registry";
import { resolve } from "./context";
import { normalizeObjective } from "../../domain/discovery/normalize";
import {manufacturing} from "./relationships";
import { confirmed } from "../matching/sources";
import { demand } from "../matching/map";
import { poolFor } from "../matching/pool";
import type { Context } from "../services/access";
import { ensure } from "../services/access";
import { resource } from "../services/authorization";
import { preferences } from "../services/settings";

function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

async function current(c: Context, raw: unknown) {
  const goal = objective.parse(raw);
  const resolved = await resource(c, goal.inquiryId);
  ensure(resolved.status === "CONFIRMED", 409);
  const { intent } = await confirmed(c, goal.inquiryId, resolved.revision, resolved.version, false);
  const {source}=await resolve(c,goal);
  const normalized = normalizeObjective(goal, source);
  ensure(normalized.ok, 409);
  return { goal, intent, buyer: demand(intent), revision: resolved.revision };
}

/** Read only approved, opted-in supplier projections through the existing bounded discovery query. */
export async function searchAuthorizedSuppliers(c: Context, rawObjective: unknown, rawInput: unknown, includeGraph=false) {
  const { goal, buyer, revision } = await current(c, rawObjective);
  ensure(goal.permittedSources.includes("authorized-suppliers"), 403);
  const parsed = supplierSearchInput.safeParse(rawInput);
  ensure(parsed.success && parsed.data.inquiryId === goal.inquiryId && parsed.data.inquiryRevision === revision, 409);
  const limit = Math.min(parsed.data.limit, goal.budget.maxCandidates, 100);
  const zone = (await preferences(c)).zone;
  const asOf=new Date().toISOString();
  const graph:ReturnType<typeof manufacturing>={relations:[],truncated:false};
  ensure(!includeGraph||(goal.permittedCapabilities.includes("capability.search")&&goal.permittedSources.includes("published-capabilities")),403);
  const found = await poolFor(c,buyer,{asOf,timeZone:zone},limit,undefined,includeGraph?
    publications=>Object.assign(graph,manufacturing(publications,asOf)):undefined);
  const records = found.all.slice(0, limit).map((candidate) => ({
    id: candidate.ref,
    kind: "supplier",
    title: candidate.name,
    status: candidate.outcome,
    evidenceRefs: ["published-snapshot:" + candidate.ref],
    attributes: {
      ...(includeGraph?{relations:graph.relations.filter(r=>r.ref==="published-snapshot:"+candidate.ref+":"+candidate.publication)}:{}),
      publicationRevision: candidate.publication,
      process: candidate.process,
      regions: candidate.regions.slice(0, 12),
      checks: candidate.checks.slice(0, 32).map((check) => ({
        dimension: check.dimension,
        mandatory: check.mandatory,
        verdict: check.verdict,
        reason: check.reason,
        reference: check.reference,
      })),
      complete: candidate.complete,
    },
  }));
  return { records, truncated: graph.truncated || found.truncated || found.all.length > limit };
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
