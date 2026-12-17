import { problem, type Issue, type Part } from "./model";
export function resources(parts: Part[]) {
  const issues: Issue[] = [],
    pools = new Map<string, { used: number; capacity: number }>();
  for (const { candidate: o, count } of parts) {
    const { capacity, resource, calendar } = o.terms;
    if (!resource || !capacity || !calendar)
      issues.push(problem(o.id, "Resource identity, window or availability unknown"));
    if (!resource || !capacity) continue;
    const previous = pools.get(resource);
    if (previous && previous.capacity !== capacity)
      issues.push(problem(o.id, "Inconsistent pool limits"));
    const next = {
      used: (previous?.used ?? 0) + count,
      capacity: Math.min(capacity, previous?.capacity ?? Infinity),
    };
    if (next.used > next.capacity) issues.push(problem(o.id, "Shared capacity exceeded", true));
    pools.set(resource, next);
  }
  return { issues, pools: [...pools].map(([resource, p]) => ({ resource, ...p })) };
}
export function slot(calendar: number[], ready: number, length: number) {
  const open = new Set(calendar);
  for (let start = ready; start + length <= 366; start++) {
    if (!open.has(start)) continue;
    let n = 0;
    while (n < length && open.has(start + n)) n++;
    if (n === length) return { start, end: start + length };
    start += n;
  }
  return null;
}
