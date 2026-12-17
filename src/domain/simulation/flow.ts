import { order } from "./events";
import type { Model, Check } from "./model";
export function flow(m: Model) {
  const stock = new Map<string, number>(),
    rows = [];
  let usable = 0,
    arrivals = 0;
  for (const t of order(m.tasks)) {
    let supplied = 0;
    const inputs = t.inputs.length
      ? t.inputs
      : t.after
          .filter((id) => m.tasks.find((p) => p.id === id)!.kind !== "milestone")
          .map((id) => ({ from: id, count: stock.get(id)! }));
    for (const i of inputs) {
      const n = stock.get(i.from);
      if (n === undefined || n < i.count) throw Error("Lot overdraw");
      stock.set(i.from, n - i.count);
      supplied += i.count;
    }
    const potential = inputs.length ? Math.floor((supplied * t.yieldBps) / 10000) : t.units;
    const produced = Math.min(potential, t.units);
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
      raw: !inputs.length && t.kind !== "milestone" ? t.units : 0,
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
