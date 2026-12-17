import { order } from "./events";
import type { Model, Check } from "./model";
export function flow(m: Model) {
  const stock = new Map<string, number>(),
    rows = [];
  let usable = 0,
    arrivals = 0;
  for (const t of order(m.tasks)) {
    let supplied = 0;
    const inputs: typeof t.inputs =
      t.kind === "milestone"
        ? []
        : t.inputs.length
          ? t.inputs
          : t.after
              .filter((id) => m.tasks.find((p) => p.id === id)!.kind !== "milestone")
              .map((id) => ({ from: id, count: stock.get(id)! }));
    if (
      !inputs.length &&
      ["transfer", "delivery", "inspection", "assembly", "rework", "hold", "loading"].includes(t.kind) &&
      t.source !== "whole"
    )
      throw Error("Missing material source");
    const groups = new Map<string, { n: number; ratio: number }>();
    for (const i of inputs) {
      const key = i.component ?? (t.kind === "assembly" ? i.from : "common");
      const group = groups.get(key) ?? { n: 0, ratio: i.ratio ?? 1 };
      if (group.ratio !== (i.ratio ?? 1)) throw Error("Conflicting ratio");
      group.n += i.count;
      groups.set(key, group);
      const n = stock.get(i.from);
      if (n === undefined || n < i.count) throw Error("Lot overdraw");
      stock.set(i.from, n - i.count);
      supplied += i.count;
    }
    const potential = inputs.length
      ? Math.min(
          ...Array.from(groups.values(), ({ n, ratio }) =>
            Math.floor((n * t.yieldBps) / (10000 * ratio)),
          ),
        )
      : t.units;
    if (t.kind === "assembly" && groups.size < 2) throw Error("Missing assembly component");
    const produced = t.kind === "milestone" ? 0 : Math.min(potential, t.units);
    if (t.reject > produced) throw Error("Rejections exceed production");
    const output = produced - t.reject + t.recover;
    const delivered = t.kind === "delivery";
    if (delivered) {
      usable += output;
      arrivals++;
    }
    stock.set(t.id, delivered || t.kind === "milestone" ? 0 : output);
    rows.push({
      id: t.id,
      inputs,
      consumed: supplied,
      raw: !inputs.length && t.kind === "work" ? Math.ceil((t.units * 10000) / t.yieldBps) : 0,
      unit: t.unit,
      produced,
      rejected: t.reject,
      recovered: t.recover,
      scrap: t.reject - t.recover,
      output,
      delivered: delivered ? output : 0,
      destination: t.destination,
    });
  }
  const quantity: Check =
    usable !== m.demand ? "FAIL" : m.singleArrival && arrivals !== 1 ? "UNKNOWN" : "PASS";
  return {
    rows,
    usable,
    quantity,
    short: Math.max(0, m.demand - usable),
    remaining: Object.fromEntries(stock),
  };
}
