import {
  check,
  decide,
  buyer,
  option,
  clock,
  type Buyer,
  type Option,
  type Check,
  type Outcome,
  type Clock,
} from "./contracts";
import { product, personalization, dependency, extra, same } from "./process";
import { quantity, material, dimensions } from "./specifications";
import { region, capacity, delivery } from "./logistics";
import { budget, verification } from "./commercial";

export function summarize(checks: Check[]) {
  const hard = checks.filter((c) => c.mandatory);
  return {
    checks,
    outcome: decide(checks),
    technical: decide(hard.filter((c) => c.technical)),
    commercial: decide(hard.filter((c) => !c.technical)),
    open: hard.filter((c) => c.verdict === "UNKNOWN").length,
    preferences: checks.filter((c) => !c.mandatory && c.verdict === "PASS").length,
  };
}
export function evaluate(raw: Buyer, facts: Option, instant: Clock) {
  const b = buyer.parse(raw),
    o = option.parse(facts),
    t = clock.parse(instant);
  const rows = [product(b, o), quantity(b, o)];
  if (b.material) rows.push(material(b, o));
  if (b.dimensions) rows.push(dimensions(b, o));
  if (b.personalization) rows.push(personalization(b, o));
  if (b.process) rows.push(dependency(b.process, o));
  rows.push(region(b, o), capacity(b, o), delivery(b, o, t), budget(b, o));
  if (b.requiresVerifiedPersonalization) rows.push(verification(b, o, t));
  if (b.preferredFinish)
    rows.push(
      check(
        "finish",
        b.preferredFinish,
        o.finish ?? "Unknown",
        o.finish && same(b.preferredFinish, o.finish) ? "PASS" : "UNKNOWN",
        "PREFERENCE",
        { mandatory: false },
      ),
    );
  rows.push(...extra(b, o));
  const stale =
    o.fresh !== "CURRENT" ||
    (o.expiry && Date.parse(o.expiry) <= Date.parse(t.asOf)) ||
    (o.observed && Date.parse(o.observed) > Date.parse(t.asOf));
  return summarize(
    rows.map((c) => {
      if (stale)
        return { ...c, verdict: "UNKNOWN" as const, reason: "STALE_CLAIM", validUntil: o.expiry };
      if (o.conditions && c.verdict === "PASS")
        return { ...c, verdict: "UNKNOWN" as const, reason: "CONDITIONAL", condition: o.conditions };
      return c;
    }),
  );
}
export type Decision = ReturnType<typeof summarize>;
export function order(a: Decision, b: Decision) {
  const rank: Record<Outcome, number> = { COMPATIBLE: 0, NEEDS_CONFIRMATION: 1, CONFLICT: 2 };
  return rank[a.outcome] - rank[b.outcome] || a.open - b.open || b.preferences - a.preferences;
}
export function choose<T extends Decision & { key: string }>(options: T[], complete: boolean) {
  const [best, ...alternatives] = [...options].sort((a, b) => order(a, b) || a.key.localeCompare(b.key));
  if (!best) throw Error("Missing option");
  if (!complete && best.outcome === "CONFLICT") {
    const gap = check("alternatives", "Complete option coverage", "Partial", "UNKNOWN", "PARTIAL_SCAN");
    return { best: { ...best, ...summarize([gap]) }, alternatives: [best, ...alternatives] };
  }
  return { best, alternatives };
}
// Each line has its own option. Never sum two declarations from the same pool.
export function joint(lines: { buyer: Buyer; option: Option }[], t: Clock) {
  if (!lines.length) throw Error("Missing lines");
  const checks = lines.flatMap((l, n) =>
    evaluate(l.buyer, l.option, t).checks.map((c) => ({ ...c, line: n + 1, id: n + 1 + "." + c.id })),
  );
  const pools = new Map<string, { demand: number; bound: number }>();
  for (const { buyer: b, option: o } of lines) {
    if (
      !o.pool ||
      (o.capacityUnit ?? b.unit) !== b.unit ||
      b.extra.some((e) => e.field === "order scope") ||
      (o.expiry && Date.parse(o.expiry) <= Date.parse(t.asOf)) ||
      (o.observed && Date.parse(o.observed) > Date.parse(t.asOf)) ||
      !o.capacityCurrent ||
      o.remainingForWindow == null ||
      o.lowerEstimate ||
      o.fresh !== "CURRENT"
    )
      continue;
    const key = o.pool + "." + b.unit;
    const previous = pools.get(key);
    pools.set(key, {
      demand: (previous?.demand ?? 0) + b.quantity,
      bound: Math.min(previous?.bound ?? Infinity, o.remainingForWindow),
    });
  }
  for (const { demand, bound } of pools.values())
    if (demand > bound)
      checks.push(
        check("capacity", String(demand), String(bound), "FAIL", "SHARED_BOTTLENECK", {
          basis: "Shared pool, aggregate units",
        }),
      );
  checks.push(
    check("joint", "Combined budget, schedule and production", "Unknown", "UNKNOWN", "JOINT_UNCONFIRMED"),
  );
  return summarize(checks);
}
