import type { Part } from "../coalition/model";
import type { Variant } from "./substitution";
import type { Study } from "./contracts";
export type Choice = { parts: Part[]; edits: { id: string; proposal: Variant }[]; extra: number };
export const original = (x: Study): Choice => ({ parts: x.parts, edits: [], extra: 0 });
export function canonical(a: Choice) {
  const rows = a.parts
    .map((p) => [p.candidate.id, p.count] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(
    [
      rows,
      a.edits.map((e) => [e.id, e.proposal] as const).sort(([a], [b]) => a.localeCompare(b)),
      a.extra,
    ],
    (_, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
        : v,
  );
}
export function changed(x: Study, a: Choice) {
  const delta = x.graph.tasks.flatMap((t) => {
    const side = (ps: Part[]) =>
      ps
        .filter((p) => p.candidate.task === t.id)
        .map((p) => ({ name: p.candidate.name, count: p.count, id: p.candidate.id }))
        .sort((a, b) => a.id.localeCompare(b.id));
    const from = side(x.parts),
      to = side(a.parts);
    const visible = ({ name, count }: (typeof from)[number]) => ({ name, count });
    return JSON.stringify(from) === JSON.stringify(to)
      ? []
      : [
          {
            task: t.id,
            from: from.map(visible),
            to: to.map(visible),
            moved: to.reduce(
              (n, i) => n + Math.max(0, i.count - (from.find((r) => r.id === i.id)?.count ?? 0)),
              0,
            ),
          },
        ];
  });
  return {
    delta,
    proposals: a.edits.map((e) => ({
      task: a.parts.find((p) => p.candidate.id === e.id)!.candidate.task,
      ...e.proposal,
    })),
    extension: a.extra,
  };
}
