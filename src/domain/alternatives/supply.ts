import { included } from "../coalition/candidates";
import { option, unique, type Option } from "../coalition/model";
import type { Study, Settings } from "./contracts";
export function evidence(o: Option) {
  return !o.fresh
    ? "stale"
    : !o.source
      ? "missing"
      : o.conditional
        ? "conditional"
        : o.participation === "declared"
          ? "declared"
          : "unconfirmed";
}
export function discover(x: Study, s: Settings) {
  if (x.options.length > 1000) throw Error("Pool bound");
  const pool = x.options
    .filter((o) => o.scope === x.scope && included(o) && x.graph.tasks.some((t) => t.id === o.task))
    .map((o) => option.parse(o));
  unique(pool.map((o) => o.id));
  if (
    [...s.exclude, ...(s.preferred ? [s.preferred] : [])].some(
      (id) => !pool.some((o) => o.supplier === id),
    )
  )
    throw Error("Unavailable restriction");
  return pool
    .filter((o) => !s.exclude.includes(o.supplier))
    .sort(
      (a, b) =>
        Number(evidence(b) === "declared") - Number(evidence(a) === "declared") ||
        a.id.localeCompare(b.id),
    );
}
