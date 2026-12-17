import { scenario } from "./model";
import type { Result } from "./outcome";
type Point = Pick<Result, "status" | "time" | "budget" | "short" | "arrivalH" | "completionH">;
export type Member = { weight: number; result: Point | null };
export function aggregate(members: Member[]) {
  if (!members.length || members.length > 10000) throw Error("Set size");
  const counts = { WITHIN_MODEL: 0, CONFLICT: 0, UNRESOLVED: 0 },
    weightByStatus = { ...counts };
  const failures = { late: 0, over: 0, short: 0, joint: 0 };
  let totalWeight = 0,
    evaluated = 0,
    coveredWeight = 0;
  for (const { result: r, weight: w } of members) {
    scenario.shape.weight.parse(w);
    totalWeight += w;
    if (!r) continue;
    evaluated++;
    coveredWeight += w;
    counts[r.status]++;
    weightByStatus[r.status] += w;
    const flags = [r.time === "FAIL", r.budget === "FAIL", r.short > 0];
    if (flags[0]) failures.late += w;
    if (flags[1]) failures.over += w;
    if (flags[2]) failures.short += w;
    if (flags.filter(Boolean).length > 1) failures.joint += w;
  }
  const complete = evaluated === members.length;
  function rank(p: number, metric: "arrivalH" | "completionH") {
    if (!complete || members.some((x) => x.result![metric] === null)) return null;
    let sum = 0;
    for (const x of [...members].sort((a, b) => a.result![metric]! - b.result![metric]!)) {
      sum += x.weight;
      if (sum * 100 >= p * totalWeight) return x.result![metric];
    }
    return null;
  }
  return {
    totalWeight,
    weightByStatus,
    counts,
    failures,
    evaluated,
    total: members.length,
    coveredWeight,
    complete,
    p50H: rank(50, "arrivalH"),
    p95H: rank(95, "arrivalH"),
    fullP95H: rank(95, "completionH"),
  };
}
