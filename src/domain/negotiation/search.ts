import { packages, type Package } from "./packages";
import type { Commercial } from "./normalize";
import type { Policy } from "./contracts";
export type Hash = (value: unknown) => string;
export function search(x: Commercial, p: Policy, stamp: string, hash: Hash, stop = () => false) {
  const seen = new Set<string>(),
    items: (Package & { key: string })[] = [];
  let considered = 0,
    termination: "EXHAUSTIVE" | "BOUNDED" | "EXHAUSTED" | "CANCELLED" = "EXHAUSTIVE";
  for (const item of packages(x, p)) {
    if (stop()) {
      termination = "CANCELLED";
      break;
    }
    if (item.delta.length > p.depth) {
      termination = "BOUNDED";
      break;
    }
    if (considered >= p.budget * 4 || items.length >= p.budget) {
      termination = "EXHAUSTED";
      break;
    }
    considered++;
    const key = hash([p.engine, stamp, item.change]);
    if (!seen.has(key)) {
      items.push({ ...item, key });
      seen.add(key);
    }
  }
  if (stop()) termination = "CANCELLED";
  return { considered, termination, items: termination === "CANCELLED" ? [] : items };
}
