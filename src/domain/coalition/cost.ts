import { calculate } from "../pricing/calculate";
import { checked } from "../pricing/money";
import { sourceTerms } from "../pricing/source";
import { timing } from "../pricing/assess";
import { overCeiling } from "../matching/commercial";
import { problem, fee, type Fee, type Graph, type Issue, type Part } from "./model";
import type { Edge } from "./edges";
export function costs(g: Graph, parts: Part[], edges: Edge[], now: string, fees: Fee[] = []) {
  const issues: Issue[] = [];
  const trace: {
    label: string;
    low: number | null;
    high: number | null;
    source: string | null;
    detail?: ReturnType<typeof calculate>;
  }[] = [];
  const add = (
    label: string,
    low: number | null,
    high: number | null,
    source: string | null,
    detail?: ReturnType<typeof calculate>,
  ) => {
    trace.push({ label, low, high, source, detail });
    if (low === null || high === null || low !== high)
      issues.push(problem(label, "Exact mandatory cost missing"));
  };
  add("Coordination", g.coordination, g.coordination, "Reviewed assumption");
  const seen = new Map<string, Fee>();
  for (const raw of fees) {
    const c = fee.parse(raw),
      key = JSON.stringify([c.scope, c.identity]),
      prior = seen.get(key);
    if (prior) {
      if (prior.amount !== c.amount || prior.currency !== c.currency)
        issues.push(problem(c.identity, "Contradictory shared fee"));
      continue;
    }
    seen.set(key, c);
    const v = c.currency === g.currency ? c.amount : null;
    add(c.identity, v, v, c.source);
  }
  for (const edge of edges)
    if (edge.remote) {
      const same =
        parts.find((p) => p.candidate.id === edge.to)?.candidate.quote?.currency === g.currency;
      add(edge.key, same ? edge.amount : null, same ? edge.amount : null, edge.source);
    }
  for (const { candidate: o, count } of parts) {
    const q = o.quote;
    if (
      !q ||
      !o.source ||
      !o.fresh ||
      o.conditional ||
      q.currency !== g.currency ||
      q.line !== o.product ||
      q.unit !== o.unit ||
      q.conditions ||
      q.exclusions
    ) {
      add(o.id, null, null, o.source);
      issues.push(problem(o.id, "Check scope, currency, validity and conditions"));
      continue;
    }
    const t = sourceTerms(q),
      expiry = timing({ now, terms: t, responseEnd: o.validThrough, expiry: q.validUntil });
    const adapted = q.quantity !== count;
    if (
      !Number.isFinite(Date.parse(expiry)) ||
      !t.delivered ||
      (adapted && (!o.tierPermission || !t.tiers.length || q.base !== null || q.total !== null))
    ) {
      add(o.id, null, null, o.source);
      issues.push(
        problem(
          o.id,
          adapted ? "Allocation has no applicable tier" : "Delivery or validity unconfirmed",
        ),
      );
      continue;
    }
    try {
      const detail = calculate({
        now,
        terms: t,
        buyerQuantity: count,
        quoteQuantity: count,
        destinations: [o.location],
        currency: q.currency,
        unitMinor: q.unitPrice,
        baseMinor: q.base,
        statedTotalMinor: q.total,
        selected: [],
        requiredExtras: ["personalization", "customization", "packaging", "freight", "tax"],
      });
      if (detail.reasons.includes("TOTAL_MISMATCH")) {
        add(o.id, null, null, o.source, detail);
        continue;
      }
      if (detail.reasons.includes("CONDITION_OPEN"))
        issues.push(problem(o.id, "Conditional adjustment"));
      add(o.id, detail.lower, detail.upper, o.source, detail);
    } catch {
      add(o.id, null, null, o.source);
      issues.push(problem(o.id, "Price basis or arithmetic requires review"));
    }
  }
  const sum = (k: "low" | "high") =>
    trace.some((r) => r[k] === null) ? null : checked(trace.reduce((n, r) => n + BigInt(r[k]!), 0n));
  const low = sum("low"),
    high = sum("high"),
    limit = g.budget;
  if (limit === null) issues.push(problem("Order", "Budget unresolved"));
  // An omitted allocation cannot reduce another allocation's established minimum.
  else if (
    overCeiling(
      low ?? checked(trace.reduce((total, row) => total + BigInt(row.low ?? 0), 0n)),
      limit,
      g.operator,
    )
  )
    issues.push(problem("Order", "Budget exceeded", true));
  return { low, high, trace, issues };
}
