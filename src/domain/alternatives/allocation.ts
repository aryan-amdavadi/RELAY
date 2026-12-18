import { lots } from "../coalition/allocate";
import type { Option, Part, Task } from "../coalition/model";
// Generate split breakpoints before ordinary pairs crowd out limited suppliers.
export function* distributions(
  task: Task,
  n: number,
  offers: Option[],
  split: boolean,
): Generator<Part[]> {
  const valid = (a: Option, q: number) => q > 0 && q < n && lots(a, q) && q <= (a.terms.capacity ?? n);
  if (split && task.split && n > 1) {
    for (const [i, a] of offers.entries())
      for (const b of offers.slice(i + 1)) {
        if (a.supplier === b.supplier) continue;
        const samples = new Set([
          a.quantity ?? 0,
          n - (b.quantity ?? 0),
          Math.floor(n / 2),
          a.terms.minimum ?? 1,
          n - (b.terms.minimum ?? 1),
          a.terms.maximum ?? 0,
          n - (b.terms.maximum ?? 0),
          a.terms.capacity ?? 0,
          n - (b.terms.capacity ?? 0),
        ]);
        for (const q of samples)
          if (valid(a, q) && valid(b, n - q))
            yield [
              { candidate: a, count: q },
              { candidate: b, count: n - q },
            ];
      }
  }
}
