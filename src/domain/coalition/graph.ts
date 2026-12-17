import { graph, unique, required, units, type Task, type Graph } from "./model";
export function topology(raw: Graph) {
  const g = graph.parse(raw),
    all = new Map(g.tasks.map((t) => [t.id, t])),
    path = new Set<string>(),
    order: Task[] = [];
  unique(g.tasks.map((t) => t.id));
  unique(g.coverage.map((c) => c.ref));
  function visit(id: string) {
    const t = all.get(id);
    if (!t || path.has(id)) throw Error("Missing or cyclic input");
    if (order.includes(t)) return;
    path.add(id);
    unique(t.inputs.map((p) => p.from));
    for (const p of t.inputs) {
      visit(p.from);
      const upstream = all.get(p.from)!;
      if (upstream.format !== p.format || upstream.unit !== p.unit) throw Error("Incompatible port");
    }
    path.delete(id);
    order.push(t);
  }
  visit(g.final);
  if (
    order.length !== all.size ||
    all.get(g.final)?.unit !== g.unit ||
    g.coverage.some((c) => c.task && !all.get(c.task)?.refs.includes(c.ref))
  )
    throw Error("Disconnected output or missing reference");
  const need = new Map([[g.final, g.quantity]]);
  for (const t of [...order].reverse())
    for (const p of t.inputs)
      need.set(
        p.from,
        units.parse((need.get(p.from) ?? 0) + required(need.get(t.id)!, p.ratio, t.yieldBps)),
      );
  return { order, need };
}
