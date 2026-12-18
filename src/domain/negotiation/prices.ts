import { group } from "../pricing/compare";
import type { Commercial } from "./normalize";
export function prices(x: Commercial, others: Commercial[]) {
  if (others.length > 1000) throw Error("Sample bound");
  const same = (a: Commercial) =>
    group(a.input) === group(x.input) &&
    a.input.terms.delivered === x.input.terms.delivered &&
    a.input.terms.packSize === x.input.terms.packSize;
  const relevant = others.filter(same);
  const values = relevant
    .flatMap((q) => (q.d.eligible && q.d.cost?.effective ? [q.d.cost.effective.roundedMinor] : []))
    .sort((a, b) => a - b);
  const n = values.length,
    lo = values[0],
    hi = values[n - 1],
    q1 = values[Math.floor(n / 4)],
    q3 = values[Math.floor((3 * n) / 4)];
  return {
    n,
    range: n >= 2 ? [lo, hi] : null,
    spread: n >= 2 ? hi - lo : null,
    outliers: n >= 5 ? values.filter((v) => v < q1 - 1.5 * (q3 - q1) || v > q3 + 1.5 * (q3 - q1)) : [],
    incompatible: others.length - relevant.length,
    stale: relevant.filter((a) => !a.valid).length,
    unconfirmed: relevant.length - n,
    warning:
      n < 2
        ? "Insufficient comparable evidence"
        : "Small scoped sample only. Review terms and rounding.",
  };
}
