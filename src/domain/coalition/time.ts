import { slot } from "./resources";
import { problem, type Graph, type Part, type Issue } from "./model";
import type { Edge } from "./edges";
import { topology } from "./graph";
// Deterministic earliest fit in reviewed task order, with a barrier at each join.
export function timeline(g: Graph, parts: Part[], edges: Edge[]) {
  const issues: Issue[] = [];
  function pass(side: 0 | 1) {
    const free = new Map<string, { end: number; id: string }>();
    const rows: {
      id: string;
      start: number;
      end: number;
      arrival: number | null;
      via: string | null;
    }[] = [];
    let complete = true;
    for (const task of topology(g).order)
      for (const { candidate: o } of parts
        .filter((p) => p.candidate.task === task.id)
        .sort((a, b) => a.candidate.id.localeCompare(b.candidate.id))) {
        const a = o.terms;
        if (!a.duration || a.setup === null || !a.calendar || !a.resource) {
          complete = false;
          continue;
        }
        let ready = 0,
          via: string | null = null,
          missing = false;
        for (const e of edges.filter((e) => e.to === o.id)) {
          const previous = rows.find((r) => r.id === e.from);
          if (!previous || !e.days) {
            missing = true;
            continue;
          }
          const next = previous.end + e.days[side];
          if (next >= ready) {
            ready = next;
            via = e.from;
          }
        }
        if (missing) {
          complete = false;
          continue;
        }
        const last = free.get(a.resource);
        if (last && last.end > ready) {
          ready = last.end;
          via = last.id;
        }
        const at = slot(a.calendar, ready, a.setup + a.duration[side]);
        if (!at) {
          complete = false;
          if (side === 0) issues.push(problem(o.id, "No declared calendar slot", true));
          continue;
        }
        free.set(a.resource, { end: at.end, id: o.id });
        const final = task.id === g.final;
        const arrival = final && a.arrival ? at.end + a.arrival[side] : null;
        if (final && arrival === null) complete = false;
        rows.push({ id: o.id, ...at, arrival, via });
      }
    const deliveries = rows.filter((r) => r.arrival !== null).sort((a, b) => b.arrival! - a.arrival!);
    if (!deliveries.length) complete = false;
    const path: string[] = [];
    let current = deliveries[0];
    while (current) {
      path.unshift(current.id);
      current = rows.find((r) => r.id === current.via)!;
    }
    return { rows, path, day: complete ? deliveries[0].arrival : null };
  }
  const earliest = pass(0),
    latest = pass(1);
  const late = (d: number) => g.deadline !== null && (g.strict ? d >= g.deadline : d > g.deadline);
  if (earliest.day !== null && late(earliest.day))
    issues.push(problem(g.final, "Arrival too late", true));
  else if (latest.day === null || earliest.day === null || g.deadline === null || late(latest.day))
    issues.push(problem(g.final, "Arrival window unresolved"));
  if (g.singleArrival && parts.filter((p) => p.candidate.task === g.final).length > 1)
    issues.push(problem(g.final, "Single arrival requires consolidation evidence"));
  return { earliest, latest, issues };
}
