import { it, expect } from "vitest";
import { model, scenario, canonical, task, controls } from "./model";
it("rejects unsafe work, unknown zones and malformed scenario controls", () => {
  const t = { stage: "box", id: "a", resource: null, duration: null, units: 1 };
  expect(task.parse(t).resource).toBeNull();
  for (const x of [
    { duration: -1 },
    { units: 1.5 },
    { windows: [[2, 1]] },
    { recover: 1 },
    { duration: 2, maximum: 1 },
  ])
    expect(task.safeParse({ ...t, ...x }).success).toBe(false);
  expect(model.shape.zone.safeParse("IST").success).toBe(false);
  for (const x of [{ added: [9, 8] }, { weight: 0 }, { result: "PASS" }, { added: [0, 2 ** 54] }])
    expect(scenario.safeParse(x).success).toBe(false);
  expect(controls.safeParse({ eventLimit: 1e7 }).success).toBe(false);
});
it("canonicalizes equivalent instants and input order without changing the source", () => {
  const m = model.parse({
    zone: "Asia/Kolkata",
    start: "2026-12-17T09:00:00+05:30",
    tasks: ["b", "a"].map((id) => ({ stage: id, id, units: 1, duration: 1, resource: id })),
    charges: [],
    deadlineOp: "LT",
    budgetOp: "LTE",
    ceilingPaise: null,
    deadlineH: null,
    demand: 1,
    sourceSearch: "capped",
  });
  const s = scenario.parse({});
  expect(canonical(m, s)).toEqual(
    canonical({ ...m, tasks: [...m.tasks].reverse(), start: "2026-12-17T03:30:00Z" }, s),
  );
  expect(m.tasks[0].id).toBe("b");
});
