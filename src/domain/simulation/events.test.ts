import { it, expect } from "vitest";
import { sampleGraph, sample as makeSample, instant } from "../coalition/sample";
import { evaluate } from "../coalition/search";
import { project } from "./projection";
import { schedule } from "./events";
export function example(serial = true, split = false) {
  const graph = sampleGraph(serial),
    parts = split
      ? ["a", "b"].map((id) => ({ candidate: makeSample(graph.tasks[0], id, 1200000, 75), count: 75 }))
      : graph.tasks.map((t, i) => ({ candidate: makeSample(t, "s" + i), count: 150 }));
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

import { fit, shifts, union } from "./calendar";
it("merges closures and applies only the declared interruption policy", () => {
  const t = example(false).m.tasks[0];
  t.closed = [
    [1, 3],
    [2, 4],
    [4, 5],
  ];
  t.setup = 1;
  expect(union(t.closed)).toEqual([[1, 5]]);
  expect(fit(t, 0, 3, "hour")?.start).toBe(5);
  t.policy = "resume";
  expect(fit(t, 0, 3, "hour")?.end).toBe(8);
  t.policy = "restart";
  expect(fit(t, 0, 3, "hour")?.end).toBe(9);
  t.policy = "unknown";
  expect(fit(t, 0, 3, "hour")).toBeNull();
  t.windows = [];
  expect(fit(t, 0, 3, "hour")).toBeNull();
});
it("maps local date closures and both DST transitions without counting skipped time", () => {
  const zone = "America/New_York";
  expect(shifts("2026-03-08T05:00:00Z", zone, 6, 1, 4, [], [])).toEqual([[1, 3]]);
  expect(shifts("2026-11-01T04:00:00Z", zone, 6, 1, 2, [], [])).toEqual([[1, 3]]);
  expect(shifts("2026-12-17T16:30:00Z", "Asia/Kolkata", 12, 22, 6, ["2026-12-18"])).toEqual([[0, 2]]);
  expect(shifts("2026-12-19T00:00:00Z", "UTC", 24, 0, 24)).toEqual([]);
});
it("serializes shared lots, exposing queue cause", () => {
  const { m } = example(false, true);
  m.tasks[2].resource = m.tasks[0].resource;
  const rows = schedule(m).rows.filter((t) => t.kind === "work");
  expect(rows[1].start).toBe(rows[0].end);
  expect(rows[1].reason).toBe("Resource queue");
});

import { gift, sample } from "./gift";
it("boards exact departures, misses the next by an hour, and withholds absent transport", () => {
  const x = { ...sample, pickupPeriodH: 96 };
  expect(schedule(gift(x)).arrivalH).toBe(240);
  const missed = schedule(gift({ ...x, inspectionH: 25 }));
  expect(missed.arrivalH).toBe(336);
  expect(missed.rows.at(-1)).toMatchObject({
    ready: 193,
    start: 288,
    wait: 95,
    reason: "Missed pickup",
  });
  expect(schedule(gift({ ...x, deliveryH: null })).arrivalH).toBeNull();
});
it("keeps local pickup slots distinct from elapsed time", () => {
  const m = gift();
  m.tasks.at(-1)!.departures = [191, 195];
  expect(schedule(m).arrivalH).toBe(243);
  m.tasks.at(-1)!.acceptance = "UNKNOWN";
  expect(schedule(m).arrivalH).toBeNull();
});

import { flow } from "./flow";
it("counts scrap once, only permits authorized rework and separates short delivery time", () => {
  const b = { ...sample, rejectedUnits: 3, recoveredUnits: 2, reworkH: 12 };
  expect(flow(gift(b)).usable).toBe(149);
  expect(schedule(gift(b)).arrivalH).toBe(252);
  expect(() => gift({ ...b, recoveredUnits: 4 })).toThrow();
  const { m } = example(false, true);
  expect(flow(m).usable).toBe(150);
  m.singleArrival = true;
  expect(flow(m).quantity).toBe("UNKNOWN");
});
it("consumes both components without creating excess assemblies", () => {
  const m = gift();
  const make = m.tasks.find((t) => t.id === "make0")!;
  m.tasks.push({ ...make, id: "lid" });
  const join = m.tasks.find((t) => t.id === "blanks")!;
  join.kind = "assembly";
  join.after.push("lid");
  join.inputs = [
    { from: "lid", count: 150 },
    { from: "make0", count: 150 },
  ];
  expect(flow(m).usable).toBe(150);
  join.inputs[0].count++;
  expect(() => flow(m)).toThrow(/overdraw/);
});

import { outcome, price } from "./outcome";
it("preserves coalition prices and evidence and handles strict and open bounds independently", () => {
  for (const { m, plan } of [example(), example(false, true), example(false)]) {
    const r = outcome(m);
    expect(r.costBoundsPaise).toEqual([plan.cost.low, plan.cost.high]);
    expect(r.status).toBe("WITHIN_MODEL");
  }
  const m = gift({ ...sample, addedCostPaise: [300000, null] });
  expect(outcome(m).budget).toBe("UNKNOWN");
  m.budgetOp = "LT";
  m.tasks[0].resource = null;
  expect(outcome(m).status).toBe("CONFLICT");
  m.charges.push(m.charges[0], { ...m.charges[0], id: "included", included: true });
  expect(price(m).costBoundsPaise).toEqual([4500000, null]);
  m.charges.push({ ...m.charges[0], id: "overflow", bounds: [Number.MAX_SAFE_INTEGER, null] });
  expect(() => price(m)).toThrow();
});
it("distinguishes exact arrival from complete quantity and straddling time", () => {
  const m = gift({ ...sample, rejectedUnits: 1 });
  expect(outcome(m)).toMatchObject({ arrivalH: 240, completionH: null, status: "CONFLICT" });
  m.tasks.at(-1)!.maximum = 120;
  expect(outcome(m).time).toBe("UNKNOWN");
});

it("conserves an odd split across two consecutive split stages with the same reviewed barriers", () => {
  const graph = sampleGraph();
  const parts = graph.tasks.flatMap((t, i) =>
    [75 - i, 75 + i].map((count, k) => ({
      candidate: makeSample(t, "press" + i + k, 1000000, count),
      count,
    })),
  );
  const plan = evaluate(graph, parts, "lab", instant);
  const m = project({
    graph,
    parts,
    plan,
    zone: "Asia/Kolkata",
    day: instant.slice(0, 10),
    search: { complete: true, termination: "done" },
  });
  expect(outcome(m)).toMatchObject({
    arrivalH: plan.schedule.latest.day! * 24,
    usable: 150,
    status: "WITHIN_MODEL",
  });
  expect(
    flow(m)
      .rows.filter((r) => r.delivered)
      .map((r) => r.delivered)
      .sort(),
  ).toEqual([74, 76]);
  expect(m.tasks.every((t) => t.unit === "boxes")).toBe(true);
});
