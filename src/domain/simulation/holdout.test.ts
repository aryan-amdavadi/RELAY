import { expect, it } from "vitest";
import { sample, gift } from "./gift";
import { execute } from "./run";
import { shifts } from "./calendar";
import { schedule } from "./events";
import { flow } from "./flow";
it("matches an independent hourly oracle across 48 closure and release combinations", () => {
  for (let k = 0; k < 48; k++) {
    const closures = [
      [k, k + 10],
      [8, 22],
      [45, 53],
    ];
    let h = k % 7,
      done = 0;
    while (done < 96) {
      if (!closures.some(([a, b]) => a <= h && h < b)) done++;
      h++;
    }
    const m = gift({ ...sample, closures, releaseH: k % 7 });
    const r = schedule(m);
    expect(r.arrivalH).toBe(h + 144);
    expect(schedule({ ...m, tasks: m.tasks.slice().reverse() })).toEqual(r);
    for (const row of r.rows)
      for (const id of row.after)
        expect(row.start!).toBeGreaterThanOrEqual(r.rows.find((t) => t.id === id)!.end!);
  }
});
it("tracks joint delay across a shared resource without overbooking", () => {
  const m = gift({ ...sample, splitLot: { resources: ["press", "press"], hours: [45, 33] } });
  const r = execute(m, { changes: [{ task: "make0", outage: [20, 28], target: "resource" }] });
  if (!("trace" in r)) throw Error();
  const jobs = r.trace.filter((t) => t.resource === "press");
  expect(jobs[1].start).toBe(jobs[0].end);
  expect(jobs[1].end).toBe(86);
});
it("holds the last usable delivery across destinations", () => {
  const m = gift();
  m.singleArrival = false;
  const end = m.tasks.at(-1)!;
  end.units = 100;
  end.inputs = [{ from: "inspect", count: 100 }];
  m.tasks.push({
    ...end,
    id: "other",
    resource: "other",
    destination: "Surat",
    units: 50,
    duration: 78,
    inputs: [{ from: "inspect", count: 50 }],
  });
  expect(flow(m).usable).toBe(150);
  expect(execute(m)).toMatchObject({ completionH: 270 });
  m.singleArrival = true;
  expect(execute(m).status).toBe("UNRESOLVED");
});
it("respects cross-zone working windows and holidays", () => {
  const m = gift();
  const transfer = m.tasks.find((t) => t.id === "blanks")!;
  transfer.windows = shifts(m.start, "Asia/Dubai", 240, 8, 22, ["2026-12-21"], []);
  expect(schedule(m).rows.find((r) => r.id === "blanks")?.start).toBe(121);
});
it("does not change prices on a delay or infer a conversion", () => {
  const m = gift();
  m.charges[0].currency = "USD";
  expect(execute(m, { changes: [{ task: "make0", delay: 20 }] })).toMatchObject({
    status: "UNRESOLVED",
    costBoundsPaise: [1800000, null],
  });
});
it("distinguishes missing resource precision from a late shipment", () => {
  const m = gift();
  m.tasks[0].resource = null;
  expect(execute(m)).toMatchObject({ status: "UNRESOLVED", time: "UNKNOWN", arrivalH: null });
});

it("waits for an eligible scheduled pickup after a closure or insufficient contiguous window", () => {
  const m = gift({ ...sample, pickupPeriodH: 96 });
  const trip = m.tasks.at(-1)!;
  trip.closed = [[192, 193]];
  expect(execute(m)).toMatchObject({ arrivalH: 336, status: "CONFLICT" });
  trip.closed = [[220, 221]];
  expect(execute(m)).toMatchObject({ arrivalH: 336 });
  trip.pickup = null;
  trip.departures = [192, 218];
  expect(execute(m).status).toBe("INCOMPLETE");
  trip.policy = "unknown";
  expect(execute(m).status).toBe("UNRESOLVED");
});
it("limits assemblies by the least supplied component after applying its ratio", () => {
  const m = gift();
  const lid = { ...m.tasks[0], id: "lid", resource: "other", units: 299 };
  m.tasks.push(lid);
  const join = m.tasks.find((t) => t.id === "blanks")!;
  join.kind = "assembly";
  join.after.push("lid");
  join.inputs = [
    { from: "make0", count: 150 },
    { from: "lid", count: 299, ratio: 2 },
  ];
  expect(execute(m)).toMatchObject({ status: "CONFLICT", usable: 149, short: 1 });
  join.inputs[1].ratio = 1;
  join.yieldBps = 9000;
  expect(execute(m)).toMatchObject({ usable: 135 });
  const end = m.tasks.find((t) => t.id === "deliver")!;
  end.after = [];
  expect(execute(m).status).toBe("INVALID");
});
