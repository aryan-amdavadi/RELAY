import { objectives, weights, type Status } from "./contracts";
export type Vector = Record<(typeof objectives)[number], number>;
export type Point = { key: string; status: Status; dimensions: Vector | null };
export function dominates(a: Vector, b: Vector) {
  return objectives.every((k) => a[k] <= b[k]) && objectives.some((k) => a[k] < b[k]);
}
export function rank<T extends Point>(rows: T[], raw: Vector) {
  const w = weights.parse(raw);
  const eligible = rows.filter((r) => r.status === "FEASIBLE" && r.dimensions);
  const ranges = objectives.map((k) => {
    const v = eligible.map((r) => r.dimensions![k]);
    return { k, lo: Math.min(...v), hi: Math.max(...v) };
  });
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  const priority = { FEASIBLE: 0, APPROVAL: 1, CONDITIONAL: 2, REJECTED: 3 };
  return rows
    .map((row) => {
      const d = row.status === "FEASIBLE" ? row.dimensions : null;
      const better = d
        ? eligible
            .filter((r) => dominates(r.dimensions!, d))
            .sort((a, b) => a.key.localeCompare(b.key))[0]
        : null;
      const gains = d
        ? ranges.map(({ k, lo, hi }) => ({
            objective: k,
            points: hi === lo ? 0 : (((100 * (hi - d[k])) / (hi - lo)) * w[k]) / total,
          }))
        : [];
      return {
        ...row,
        dominatedBy: better?.key ?? null,
        frontier: !!d && !better,
        score: d
          ? Math.min(
              100,
              gains.reduce((n, g) => n + g.points, 0),
            )
          : null,
        gains,
      };
    })
    .sort(
      (a, b) =>
        priority[a.status] - priority[b.status] ||
        Number(b.frontier) - Number(a.frontier) ||
        (b.score ?? 0) - (a.score ?? 0) ||
        a.key.localeCompare(b.key),
    );
}
