import "server-only";
import { objective } from "../../domain/discovery/contracts";
import { supplierSearchInput } from "../../domain/discovery/registry";
import type { Context } from "../services/access";
import { ensure } from "../services/access";
import { plans } from "../coalition/plans";

/** Use the existing finite coalition search as an advisory read; never append a reviewed plan. */
export async function discoverCoalitions(c: Context, rawObjective: unknown, rawInput: unknown) {
  const goal = objective.parse(rawObjective);
  ensure(goal.permittedCapabilities.includes("coalition.discover"),403);
  ensure(goal.categories.includes("coalition") || goal.categories.includes("capacity") || goal.categories.includes("comprehensive"), 403);
  ensure(goal.permittedSources.includes("authorized-suppliers") && goal.permittedSources.includes("coalitions") && goal.permittedSources.includes("published-capabilities"), 403);
  const input = supplierSearchInput.safeParse(rawInput);
  ensure(input.success && input.data.inquiryId === goal.inquiryId, 409);
  const limit = Math.min(input.data.limit, goal.budget.maxCandidates, 50);
  const preview = await plans(c, { operation: "preview", id: goal.inquiryId, recipe: {} });
  const source = preview.source;
  ensure(source && source.version > 0, 409);
  const result = await plans(c, {
    operation: "search",
    id: goal.inquiryId,
    recipe: {},
    filters: {},
    stamp: source.stamp,
    confirmed: true,
  });
  const report = result.result;
  const records = (report?.plans ?? []).slice(0, Math.min(limit, 24)).map((plan) => ({
    id: plan.choice,
    kind: "coalition",
    title: plan.assignments.map((x) => x.name).join(" + ") || "Hypothetical supplier allocation",
    status: plan.status === "eligible" ? "HYPOTHETICAL_ELIGIBLE" : plan.status === "conflict" ? "CONFLICT" : "UNRESOLVED",
    evidenceRefs: plan.assignments.map((x) => "published-allocation:" + x.publication),
    attributes: {
      stamp: source.stamp,
      nonbinding: true,
      suppliers: plan.suppliers,
      assignments: plan.assignments.map(({ name, count, task }) => ({ name, count, task })),
      issues: plan.issues.slice(0, 32).map(({ kind, reason, at }) => ({ kind, reason, at })),
      cost: { low: plan.cost.low, high: plan.cost.high },
      schedule: plan.schedule,
    },
  }));
  return { records, truncated: !!report?.coverage && !report.coverage.complete };
}
