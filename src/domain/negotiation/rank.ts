import { axes, weights, type Vector, type Status } from "./contracts";
export type Point = { status: Status; key: string; dimensions: Record<keyof Vector, number | null> };
export function rank<T extends Point>(rows: T[], raw: Vector) {
  const w = weights.parse(raw),
    sum = Object.values(w).reduce((a, b) => a + b, 0);
  const ok = rows.filter((r) => r.status === "FEASIBLE");
  const domains = axes.flatMap((k) => {
    const nums = ok.map((r) => r.dimensions[k]);
    if (!nums.length || nums.some((v) => v === null)) return [];
    return [{ k, lo: Math.min(...(nums as number[])), hi: Math.max(...(nums as number[])) }];
  });
  return rows
    .map((a) => {
      const eligible = a.status === "FEASIBLE";
      const better = eligible
        ? ok
            .filter(
              (b) =>
                domains.every(({ k }) => b.dimensions[k]! <= a.dimensions[k]!) &&
                domains.some(({ k }) => b.dimensions[k]! < a.dimensions[k]!),
            )
            .sort((a, b) => a.key.localeCompare(b.key))[0]
        : undefined;
      const gains = eligible
        ? domains.map(({ k, lo, hi }) => ({
            axis: k,
            points: lo === hi ? 0 : ((100 * w[k]) / sum) * ((hi - a.dimensions[k]!) / (hi - lo)),
          }))
        : [];
      const score = eligible
        ? Math.min(
            100,
            gains.reduce((v, g) => v + g.points, 0),
          )
        : null;
      return { ...a, gains, score, frontier: eligible && !better, dominatedBy: better?.key ?? null };
    })
    .sort(
      (a, b) =>
        Number(b.frontier) - Number(a.frontier) ||
        (b.score ?? -1) - (a.score ?? -1) ||
        a.key.localeCompare(b.key),
    );
}
