import { it, expect } from "vitest";
import { gift } from "./gift";
import { replay, overlay } from "./scenario";
it("applies overlapping prerequisites once and leaves source facts intact", () => {
  const m = gift(),
    copy = structuredClone(m);
  expect(
    replay(m, {
      changes: [
        { task: "make0", delay: 24 },
        { task: "art", delay: 60 },
      ],
    }).result.arrivalH,
  ).toBe(264);
  expect(replay(m, { changes: [{ task: "art", delay: 24 }] }).result.arrivalH).toBe(240);
  expect(m).toEqual(copy);
  expect(() => overlay(m, { changes: [{ task: "art", duration: 0 }] })).toThrow();
});
it("retains unknown transit under a hypothetical and links facility closures", () => {
  const m = gift();
  m.tasks.at(-1)!.duration = null;
  m.tasks.find((t) => t.id === "print")!.facility = "factory";
  const s = overlay(m, {
    changes: [
      { task: "make0", outage: [10, 20], target: "facility" },
      { task: "deliver", assume: 48 },
    ],
  });
  expect(s.tasks.filter((t) => t.closed.length)).toHaveLength(2);
  expect(replay(s).result.status).toBe("UNRESOLVED");
});

import { explain, sensitivity } from "./sensitivity";
it("distinguishes precedence float, changed paths and explored release thresholds", () => {
  const m = gift(),
    s = sensitivity(m, "art", 90);
  expect(s).toMatchObject({ float: 36, firstImpact: 37, lastPassing: 84, freight: 300000 });
  const { baseline, result } = replay(m, { changes: [{ task: "art", delay: 37 }] });
  expect(explain(baseline, result)).toMatchObject({ first: "art", switched: true, arrivalDelta: 1 });
  m.budgetOp = "LT";
  expect(sensitivity(m, "make0", 1).freight).toBe(299999);
});

import { aggregate } from "./batch";
it("retains tail weight, short shipments and missing mass", () => {
  const x = { weight: 95, result: replay(gift()).result },
    y = {
      weight: 5,
      result: replay(gift(), { changes: [{ task: "make0", delay: 49 }], reject: 1 }).result,
    };
  expect(aggregate([x, y])).toMatchObject({
    p95H: 240,
    fullP95H: null,
    failures: { late: 5, joint: 5 },
    weightByStatus: { CONFLICT: 5 },
  });
  expect(aggregate([x, { ...y, result: null }])).toMatchObject({
    complete: false,
    coveredWeight: 95,
    totalWeight: 100,
    p50H: null,
  });
  expect(() => aggregate([{ ...x, weight: 0 }])).toThrow();
});

import { sampleSet } from "./sampling";
it("replays a recorded seed independent of input order and samples whole correlated shocks", () => {
  const scenarios = [
    { name: "Normal", weight: 9 },
    { name: "Both", weight: 1, reject: 1, added: [400000, 400000] },
  ];
  const a = sampleSet(gift(), scenarios, 497, 1000);
  expect(a).toEqual(sampleSet(gift(), scenarios.reverse(), 497, 1000));
  expect(a.sampled.failures.joint).toBe(a.sampled.counts.CONFLICT);
  expect(a.diagnostics.at(-1)?.reference).toBe(0.1);
  expect(() => sampleSet(gift(), scenarios, 0, 10)).toThrow();
});

import { execute, batch } from "./run";
it("separates omitted trace rows from horizon exhaustion, cancellation and invalid inputs", () => {
  const m = gift();
  expect(execute(m, {}, { traceLimit: 1 })).toMatchObject({ truncated: true, arrivalH: 240 });
  for (const cap of [{ until: 239 }, { eventLimit: 1 }])
    expect(execute(m, {}, cap).status).toBe("INCOMPLETE");
  expect(execute(m, {}, {}, () => true)).toEqual({ status: "CANCELLED" });
  expect(execute(m, { changes: [{ task: "unknown" }] }).status).toBe("INVALID");
  m.tasks[0].windows = [];
  expect(execute(m).status).toBe("INCOMPLETE");
});
it("preserves the denominator on interruption", () => {
  let n = 0;
  expect(batch(gift(), [{}, {}, {}], () => ++n > 3)).toMatchObject({
    total: 3,
    evaluated: 1,
    p95H: null,
    complete: false,
  });
  expect(() => batch(gift(), Array(1001).fill({}))).toThrow();
});
