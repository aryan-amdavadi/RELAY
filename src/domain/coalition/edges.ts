import { problem, type Graph, type Part, type Issue } from "./model";
export function links(g: Graph, parts: Part[]) {
  const issues: Issue[] = [],
    edges = [];
  for (const t of g.tasks)
    for (const input of t.inputs) {
      const incoming = parts.filter((p) => p.candidate.task === input.from);
      for (const { candidate: b } of parts.filter((p) => p.candidate.task === t.id))
        for (const { candidate: a } of incoming) {
          const key = a.id + " → " + b.id;
          const remote =
            a.supplier !== b.supplier || !a.terms.facility || a.terms.facility !== b.terms.facility;
          const h = b.terms.handoff;
          if (remote) {
            if (b.terms.accepts !== true)
              issues.push(problem(key, "Third-party input acceptance", b.terms.accepts === false));
            if (!h || h.route !== true || !h.days || h.amount === null)
              issues.push(
                problem(key, "Transfer route, custody, packaging, cost or time", h?.route === false),
              );
          }
          edges.push({
            key,
            from: a.id,
            to: b.id,
            remote,
            source: b.source,
            details: remote ? h : null,
            days: remote ? (h?.days ?? null) : ([0, 0] as [number, number]),
            amount: remote ? (h?.amount ?? null) : 0,
          });
        }
    }
  return { edges, issues };
}
export type Edge = ReturnType<typeof links>["edges"][number];
