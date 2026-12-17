import { type Model, type Task, model } from "./model";
import { departure } from "./pickup";
import { unique } from "../coalition/model";
export function order(tasks: Task[]) {
  unique(tasks.map((t) => t.id));
  const todo = new Map(tasks.map((t) => [t.id, t])),
    out: Task[] = [];
  for (const t of tasks) {
    unique(t.after);
    if (t.after.some((id) => !todo.has(id)) || t.inputs.some((i) => !t.after.includes(i.from)))
      throw Error("Missing dependency");
  }
  while (todo.size) {
    const next = [...todo.values()]
      .filter((t) => !t.after.some((id) => todo.has(id)))
      .sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id))[0];
    if (!next) throw Error("Dependency cycle");
    out.push(next);
    todo.delete(next.id);
  }
  if (!out.some((t) => t.kind === "delivery")) throw Error("No delivery");
  return out;
}
export type EventRow = {
  id: string;
  kind: Task["kind"];
  stage: string;
  resource: string | null;
  after: string[];
  causes: string[];
  ready: number | null;
  start: number | null;
  end: number | null;
  wait: number | null;
  work: number | null;
  setup: number;
  reason: string;
  units: number;
  source: string;
  segments: number[][];
};
import { fit } from "./calendar";
export function schedule(raw: Model, upper = false) {
  const m = model.parse(raw),
    tasks = order(m.tasks),
    done = new Map<string, EventRow>(),
    free = new Map<string, EventRow>();
  for (const t of tasks) {
    const parents = t.after.map((id) => done.get(id)!);
    const last = t.resource ? free.get(t.resource) : undefined;
    const ready = parents.some((p) => p.end === null)
      ? null
      : Math.max(t.release, ...parents.map((p) => p.end!));
    const at = ready === null || last?.end === null ? null : Math.max(ready, last?.end ?? 0);
    const causes = [
      ...new Set([...parents, ...(last ? [last] : [])].filter((p) => p.end === at).map((p) => p.id)),
    ].sort();
    const work = upper && t.maximum !== undefined ? t.maximum : t.duration;
    const depart = at === null ? null : departure(t, at);
    const slot =
      depart !== null && work !== null && t.resource && t.acceptance === "PASS"
        ? fit(t, depart, work, m.precision)
        : null;
    const reason = !slot
      ? at === null
        ? "Prerequisite unavailable"
        : t.acceptance !== "PASS"
          ? "Acceptance unconfirmed"
          : !t.resource
            ? "Resource unconfirmed"
            : work === null
              ? "Duration unknown"
              : depart === null
                ? "No departure"
                : t.policy === "unknown"
                  ? "Restart policy unconfirmed"
                  : "No working window"
      : (t.pickup || t.departures) && slot.start > at!
        ? "Missed pickup"
        : last && last.end! > ready!
          ? "Resource queue"
          : slot.start > at!
            ? "Calendar wait"
            : "Ready";
    const row: EventRow = {
      id: t.id,
      kind: t.kind,
      stage: t.stage,
      resource: t.resource,
      after: t.after,
      causes,
      ready,
      start: slot?.start ?? null,
      end: slot?.end ?? null,
      wait: slot ? slot.end - ready! - work! - t.setup : null,
      work,
      setup: t.setup,
      reason,
      units: t.units,
      source: t.source,
      segments: slot?.segments ?? [],
    };
    done.set(t.id, row);
    if (t.resource) free.set(t.resource, row);
  }
  const rows = [...done.values()],
    arrivals = rows.filter((r) => r.kind === "delivery"),
    arrivalH = arrivals.some((r) => r.end === null) ? null : Math.max(...arrivals.map((r) => r.end!));
  const critical = new Set<string>();
  function walk(id: string) {
    if (critical.has(id)) return;
    critical.add(id);
    done.get(id)!.causes.forEach(walk);
  }
  for (const r of arrivals) if (r.end === arrivalH) walk(r.id);
  return { rows, arrivalH, critical: [...critical].reverse() };
}
