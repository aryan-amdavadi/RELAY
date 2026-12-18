import type { Study, Settings } from "./contracts";
import { discover } from "./supply";
import { replace, rosters } from "./coalitions";
import { canonical, original, type Choice } from "./changes";
import { extension } from "./approval";
export function generate(x: Study, s: Settings, stop = () => false) {
  const pool = discover(x, s);
  const { menus, clipped } = rosters(x, s, pool);
  const base = original(x),
    seen = new Set([canonical(base)]);
  const choices: Choice[] = [];
  let considered = 0,
    cut = false,
    capacity = false,
    cancelled = false;
  const queue = [{ a: base, level: 0, next: 0 }];
  const cap = s.budget * 8;
  for (let i = 0; i < queue.length && !capacity && !cancelled; i++) {
    const { a, level, next } = queue[i];
    function push(b: Choice, k: number) {
      if (cancelled || capacity) return;
      if (stop()) {
        cancelled = true;
        return;
      }
      if (level >= s.depth) {
        cut = true;
        return;
      }
      if (considered >= cap || choices.length >= s.budget) {
        capacity = true;
        return;
      }
      considered++;
      const key = canonical(b);
      if (seen.has(key)) return;
      seen.add(key);
      choices.push(b);
      queue.push({ a: b, level: level + 1, next: k });
    }
    if (next <= menus.length && extension(x.graph.deadline, s.extension))
      push({ ...a, extra: s.extension }, menus.length + 1);
    for (const [j, p] of a.parts.entries()) {
      const k = menus.length + 1 + j;
      if (next > k) continue;
      for (const proposal of p.candidate.terms.alternates ?? [])
        if (s.categories.includes(proposal.kind))
          push({ ...a, edits: [...a.edits, { id: p.candidate.id, proposal }] }, k + 1);
    }
    for (let j = next; j < menus.length && !capacity && !cancelled; j++) {
      for (const row of menus[j].slice(1)) push({ ...a, parts: replace(a.parts, row) }, j + 1);
    }
  }
  const termination =
    cancelled || stop()
      ? ("CANCELLED" as const)
      : capacity
        ? ("EXHAUSTED" as const)
        : clipped || cut || x.truncated
          ? ("BOUNDED" as const)
          : ("EXHAUSTIVE" as const);
  return { choices: termination === "CANCELLED" ? [] : choices, considered, termination };
}
