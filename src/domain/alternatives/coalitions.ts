import { topology } from "../coalition/graph";
import type { Option, Part } from "../coalition/model";
import type { Settings, Study } from "./contracts";
import { distributions } from "./allocation";
export function rosters(x: Study, s: Settings, pool: Option[]) {
  const { order, need } = topology(x.graph);
  let clipped = false;
  const menus = order.map((t) => {
    const original = x.parts.filter((p) => p.candidate.task === t.id);
    const all = pool.filter((o) => o.task === t.id);
    if (all.length > 24) clipped = true;
    const offers = all.slice(0, 24),
      n = need.get(t.id)!;
    const choices: Part[][] = [original];
    const has = (o: Option) => original.some((p) => p.candidate.id === o.id);
    const permitted = (o: Option) =>
      has(o) ||
      s.categories.includes("supplier") ||
      (order.length > 1 && s.categories.includes("coalition"));
    if (s.categories.includes("allocation") && t.split) {
      const pairs = offers.filter((o) => permitted(o) || s.categories.includes("coalition"));
      if (pairs.length > 1) clipped = true;
      for (const row of distributions(t, n, pairs, true)) {
        choices.push(row);
        if (choices.length >= 17) break;
      }
    }
    for (const candidate of offers.filter(permitted)) {
      if (
        original.length > 1 &&
        !s.categories.includes("allocation") &&
        !s.categories.includes("coalition")
      )
        continue;
      if (original.length === 1 && has(candidate)) continue;
      choices.push([{ candidate, count: n }]);
    }
    return choices;
  });
  return { menus, clipped };
}
export function replace(parts: Part[], next: Part[]) {
  return [...parts.filter((p) => p.candidate.task !== next[0].candidate.task), ...next].sort((a, b) =>
    a.candidate.id.localeCompare(b.candidate.id),
  );
}
