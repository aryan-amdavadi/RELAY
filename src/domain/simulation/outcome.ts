import { checked } from "../pricing/money";
import { overCeiling } from "../matching/commercial";
import { type Bounds, type Check, type Model, model } from "./model";
import { flow } from "./flow";
import { schedule } from "./events";
export function compare([low, high]: Bounds, limit: number | null, op: "LTE" | "LT"): Check {
  if (limit === null) return "UNKNOWN";
  if (overCeiling(low, limit, op)) return "FAIL";
  return high !== null && !overCeiling(high, limit, op) ? "PASS" : "UNKNOWN";
}
export function price(m: Model) {
  const seen = new Map<string, string>();
  let low = 0n,
    high: bigint | null = 0n;
  for (const c of m.charges) {
    const identity = c.source + "." + c.id;
    if (seen.has(identity)) {
      if (seen.get(identity) !== JSON.stringify(c)) throw Error("Conflicting cost identity");
      continue;
    }
    seen.set(identity, JSON.stringify(c));
    if (c.included) continue;
    if (c.currency !== m.currency) {
      high = null;
      continue;
    }
    low += BigInt(c.bounds[0]);
    high = high === null || c.bounds[1] === null ? null : high + BigInt(c.bounds[1]);
  }
  const bounds: Bounds = [checked(low), high === null ? null : checked(high)];
  return {
    costBoundsPaise: bounds,
    budget: compare(bounds, m.ceilingPaise, m.budgetOp),
    headroom: m.ceilingPaise !== null && bounds[1] !== null ? m.ceilingPaise - bounds[1] : null,
  };
}
export function outcome(raw: Model) {
  const m = model.parse(raw),
    early = schedule(m),
    late = m.tasks.some((t) => t.maximum !== undefined && t.maximum !== t.duration)
      ? schedule(m, true)
      : early;
  const flowResult = flow(m),
    cost = price(m);
  const arrivalH = early.arrivalH === late.arrivalH ? late.arrivalH : null,
    slackH = arrivalH === null || m.deadlineH === null ? null : m.deadlineH - arrivalH;
  const time: Check =
    early.arrivalH === null
      ? "UNKNOWN"
      : compare([early.arrivalH, late.arrivalH], m.deadlineH, m.deadlineOp);
  const checks: Check[] = [
    time,
    cost.budget,
    flowResult.quantity,
    ...m.tasks.map((t) => t.acceptance),
    ...m.issues.map((i) => i.check),
  ];
  const status = checks.includes("FAIL")
    ? ("CONFLICT" as const)
    : checks.includes("UNKNOWN")
      ? ("UNRESOLVED" as const)
      : ("WITHIN_MODEL" as const);
  const failures = [
    time === "FAIL" ? "late" : "",
    cost.budget === "FAIL" ? "over budget" : "",
    flowResult.quantity === "FAIL" ? "quantity" : "",
    ...m.tasks.filter((t) => t.acceptance === "FAIL").map((t) => t.id + " acceptance"),
    ...m.issues.filter((i) => i.check === "FAIL").map((i) => i.reason),
  ].filter(Boolean);
  return {
    status,
    ...cost,
    arrivalH,
    arrivalRange: [early.arrivalH, late.arrivalH],
    completionH: flowResult.quantity === "PASS" ? arrivalH : null,
    slackH,
    time,
    usable: flowResult.usable,
    quantity: flowResult.quantity,
    short: flowResult.short,
    flow: flowResult.rows,
    trace: late.rows,
    critical: late.critical,
    failures,
    issues: m.issues,
    evidenceComplete: !checks.includes("UNKNOWN"),
    sourceSearch: m.sourceSearch,
  };
}
export type Result = ReturnType<typeof outcome>;
