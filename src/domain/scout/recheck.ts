import { resolution } from "./resolution";
import { contradictions } from "./contradictions";
import type { Reply } from "./answers";
import type { Preview } from "./disclosure";
import { option, type Buyer, type Check, type Clock } from "../matching/contracts";
import { summarize } from "../matching/engine";
import { budget } from "../matching/commercial";
import { capacity, delivery } from "../matching/logistics";
export function recheck(
  b: Buyer,
  checks: Check[],
  v: Preview,
  r: Reply,
  t: Clock,
  submitted: string,
  previous?: Reply,
) {
  const result = resolution(v, r, t.asOf.slice(0, 10)),
    issues = contradictions(r, checks, previous, submitted, b.quantity);
  const q = r.quote;
  const updated = checks.map((k) => {
    const claim = result.claims.find((x) => x.question === k.id);
    if (
      !claim?.resolved ||
      k.verdict !== "UNKNOWN" ||
      ["STALE_CLAIM", "CONDITIONAL", "DISPUTED", "EXTERNAL_DEPENDENCY"].includes(k.reason) ||
      k.condition ||
      r.quote?.conditions ||
      issues.some((x) => x.id === k.id)
    )
      return k;
    const observed = String(claim.normalized);
    const patch = (x: Check) => ({ ...x, reference: "Inquiry declaration · " + k.id });
    if (k.id === "budget" && q && result.pricing?.complete)
      return patch(
        budget(
          b,
          option.parse({
            product: b.product,
            unit: q.unit,
            priceCurrency: q.currency,
            finalOrderTotalMinor: q.total,
            priceBasisComplete: true,
          }),
        ),
      );
    if (k.id === "capacity" && typeof claim.normalized === "number")
      return patch(
        capacity(
          b,
          option.parse({
            product: b.product,
            remainingForWindow: claim.normalized,
            capacityCurrent: true,
            capacityUnit: b.unit,
          }),
        ),
      );
    if (k.id === "delivery" && Array.isArray(claim.normalized) && v.fields.destinations)
      return patch(
        delivery(
          b,
          option.parse({
            product: b.product,
            earliestArrival: claim.normalized[0],
            latestArrival: claim.normalized[1],
          }),
          t,
        ),
      );
    if (k.id === "region" && !v.fields.destinations) return k;
    if (k.id === "personalization" && !v.fields.specifications) return k;
    if (k.id === "quantity" && k.reason !== "BATCH_UNKNOWN") return k;
    if (
      !["quantity", "product", "personalization", "region"].includes(k.id) ||
      (!claim.denied && observed !== "yes")
    )
      return k;
    return patch({
      ...k,
      observed: claim.denied ? "Supplier declined capability" : "Supplier confirmed",
      verdict: claim.denied ? "FAIL" : "PASS",
      reason: claim.denied ? "INQUIRY_DENIAL" : "INQUIRY_CONFIRMED",
    });
  });
  const before = summarize(checks),
    after = summarize(updated);
  return {
    before: before.outcome,
    after: after.outcome,
    checks: updated,
    changes: updated.filter((k, i) => k !== checks[i]).map((k) => ({ id: k.id, verdict: k.verdict })),
    remaining: updated.filter((k) => k.mandatory && k.verdict === "UNKNOWN").map((k) => k.id),
    issues,
    ...result,
  };
}
export function reconcile(
  parts: { result: ReturnType<typeof recheck>; source: string; number: number }[],
) {
  const newest = parts[0].result;
  const claims = parts.flatMap(({ result, source, number }, i) =>
    result.claims
      .filter(
        (c) => !parts.slice(0, i).some((x) => x.result.claims.some((a) => a.question === c.question)),
      )
      .map((c) => ({ ...c, sourceId: source, number })),
  );
  const checks = newest.checks.map((k) => {
    const claim = claims.find((a) => a.question === k.id);
    const part = parts.find((x) => x.source === claim?.sourceId);
    if (!claim || !part || !claim.resolved || newest.issues.some((x) => x.id === k.id)) return k;
    return part.result.checks.find((check) => check.id === k.id) ?? k;
  });
  return {
    ...newest,
    checks,
    claims,
    after: summarize(checks).outcome,
    remaining: checks.filter((k) => k.mandatory && k.verdict === "UNKNOWN").map((k) => k.id),
    changes: checks
      .filter((k) => k.reference.startsWith("Inquiry declaration"))
      .map((k) => ({ id: k.id, verdict: k.verdict })),
    unresolved: claims.filter((a) => !a.resolved).map((a) => a.question),
  };
}
