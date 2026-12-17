import type { Task } from "./model";
export function departure(t: Task, at: number) {
  if (t.departures && t.pickup) throw Error("Ambiguous pickup");
  if (t.departures) return [...t.departures].sort((a, b) => a - b).find((x) => x >= at) ?? null;
  return t.pickup ? Math.ceil(at / t.pickup) * t.pickup : at;
}
