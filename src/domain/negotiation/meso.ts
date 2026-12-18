import type { Status } from "./contracts";
export function equivalent(
  rows: { key: string; status: Status; score: number | null; frontier: boolean }[],
  tolerance: number,
) {
  if (!Number.isInteger(tolerance) || tolerance < 0 || tolerance > 10) throw Error("Tolerance");
  const valid = rows.filter((r) => r.status === "FEASIBLE" && r.frontier && r.score != null);
  for (const a of valid) {
    if (a.score === 0) continue;
    const set = [
      ...new Set(
        valid
          .filter(
            (b) => Math.abs(a.score! - b.score!) <= tolerance && b.score! > 0 && b.score! <= a.score!,
          )
          .map((r) => r.key),
      ),
    ].slice(0, 3);
    if (set.length >= 2)
      return {
        set,
        tolerance,
        reason:
          "Mutually exclusive options within the buyer utility tolerance. Supplier preferences unknown.",
      };
  }
  return {
    set: [] as string[],
    tolerance,
    reason: "Insufficient nondominated proposals within the selected utility tolerance.",
  };
}
