import { units, problem, type Option, type Part, type Task, type Issue } from "./model";
export function lots(o: Option, n: number) {
  const { minimum, maximum, lot } = o.terms;
  return (
    (minimum === null || n >= minimum) &&
    (maximum === null || n <= maximum) &&
    (lot === null || n % lot === 0)
  );
}
export function conservation(t: Task, n: number, parts: Part[]) {
  const issues: Issue[] = [];
  if (parts.reduce((s, p) => s + units.parse(p.count), 0) !== n)
    issues.push(problem(t.id, "Output does not equal required quantity", true));
  if (
    parts.length > 1 &&
    (!t.split || new Set(parts.map((p) => p.candidate.supplier)).size !== parts.length)
  )
    issues.push(problem(t.id, "Split not interchangeable", true));
  for (const { candidate: o, count } of parts) {
    if (!lots(o, count)) issues.push(problem(o.id, "Minimum, maximum or lot conflict", true));
    if (!o.terms.minimum || !o.terms.maximum || !o.terms.lot)
      issues.push(problem(o.id, "Order limits unknown"));
  }
  return issues;
}
// Charge rejected choices to the search budget as well as usable branches.
export function* allocate(t: Task, n: number, options: Option[]): Generator<Part[] | null> {
  for (const candidate of options) yield lots(candidate, n) ? [{ candidate, count: n }] : null;
  if (!t.split) return;
  for (const [i, a] of options.entries())
    for (const b of options.slice(i + 1)) {
      if (a.supplier === b.supplier) {
        yield null;
        continue;
      }
      const start = Math.floor(n / 2);
      for (let j = 0; j < n - 1; j++) {
        const q = start + (j % 2 ? 1 : -1) * Math.ceil(j / 2);
        yield q > 0 && q < n && lots(a, q) && lots(b, n - q)
          ? [
              { candidate: a, count: q },
              { candidate: b, count: n - q },
            ]
          : null;
      }
    }
}
