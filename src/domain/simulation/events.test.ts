import { it, expect } from "vitest";
import { sampleGraph, sample, instant } from "../coalition/sample";
import { evaluate } from "../coalition/search";
import { project } from "./projection";
import { schedule } from "./events";
export function example(serial = true, split = false) {
  const graph = sampleGraph(serial),
    parts = split
      ? ["a", "b"].map((id) => ({ candidate: sample(graph.tasks[0], id, 1200000, 75), count: 75 }))
      : graph.tasks.map((t, i) => ({ candidate: sample(t, "s" + i), count: 150 }));
  const plan = evaluate(graph, parts, "lab", instant);
  const m = project({
    graph,
    parts,
    plan,
    zone: "Asia/Kolkata",
    day: instant.slice(0, 10),
    search: { complete: false, termination: "plan limit" },
  });
  return { m, plan };
}
it("preserves unchanged serial, parallel and whole arrivals and capped scope", () => {
  for (const { m, plan } of [example(), example(false, true), example(false)]) {
    const r = schedule(m);
    expect(r.arrivalH).toBe(plan.schedule.latest.day! * 24);
    expect(m.sourceSearch).toBe("plan limit");
    expect(schedule({ ...m, tasks: [...m.tasks].reverse() })).toEqual(r);
  }
});
it("rejects missing and cyclic events", () => {
  const { m } = example();
  m.tasks[0].after = ["missing"];
  expect(() => schedule(m)).toThrow(/Missing/);
  m.tasks[0].after = [m.tasks.at(-1)!.id];
  expect(() => schedule(m)).toThrow(/cycle/);
});
