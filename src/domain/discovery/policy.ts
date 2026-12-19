import { z } from "zod";
import { capabilityId, source } from "./contracts";

const request = z.strictObject({
  authorized: z.boolean(),
  tenantScoped: z.boolean(),
  capability: capabilityId,
  source: source,
  permittedCapabilities: z.array(capabilityId).max(12),
  prohibitedCapabilities: z.array(capabilityId).max(12),
  permittedSources: z.array(source).max(9),
  requiredApproval: z.boolean(),
  approvalGranted: z.boolean(),
  evidenceSufficient: z.boolean(),
  budgetAvailable: z.boolean(),
  cancelled: z.boolean(),
  sourceCurrent: z.boolean(),
  commercialWithinScope: z.boolean(),
  dataAllowed: z.boolean(),
});

export type PolicyDecision =
  | { outcome: "allowed"; reason: "all-checks-passed" }
  | {
      outcome: "denied" | "requires-approval" | "insufficient-evidence" | "budget-exhausted" | "cancelled";
      reason:
        | "unauthorized"
        | "tenant-scope-missing"
        | "capability-not-permitted"
        | "capability-prohibited"
        | "source-not-permitted"
        | "approval-required"
        | "evidence-insufficient"
        | "budget-exhausted"
        | "cancelled"
        | "source-stale"
        | "commercial-boundary-exceeded"
        | "data-access-denied";
    };

export function evaluatePolicy(raw: unknown): PolicyDecision {
  const parsed = request.safeParse(raw);
  if (!parsed.success) return { outcome: "denied", reason: "unauthorized" };
  const x = parsed.data;
  if (x.cancelled) return { outcome: "cancelled", reason: "cancelled" };
  if (!x.authorized) return { outcome: "denied", reason: "unauthorized" };
  if (!x.tenantScoped) return { outcome: "denied", reason: "tenant-scope-missing" };
  if (x.prohibitedCapabilities.includes(x.capability))
    return { outcome: "denied", reason: "capability-prohibited" };
  if (!x.permittedCapabilities.includes(x.capability))
    return { outcome: "denied", reason: "capability-not-permitted" };
  if (!x.permittedSources.includes(x.source)) return { outcome: "denied", reason: "source-not-permitted" };
  if (!x.dataAllowed) return { outcome: "denied", reason: "data-access-denied" };
  if (!x.commercialWithinScope) return { outcome: "denied", reason: "commercial-boundary-exceeded" };
  if (x.requiredApproval && !x.approvalGranted)
    return { outcome: "requires-approval", reason: "approval-required" };
  if (!x.evidenceSufficient) return { outcome: "insufficient-evidence", reason: "evidence-insufficient" };
  if (!x.sourceCurrent) return { outcome: "denied", reason: "source-stale" };
  if (!x.budgetAvailable) return { outcome: "budget-exhausted", reason: "budget-exhausted" };
  return { outcome: "allowed", reason: "all-checks-passed" };
}

export function canExecute(decision: PolicyDecision): boolean {
  return decision.outcome === "allowed";
}
