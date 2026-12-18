import { expect, it } from "vitest";

import { fixture } from "./fixture";
import { find } from "./find";
import { generate } from "./generate";
import { settings, balanced } from "./contracts";
import { canonical } from "./changes";
import { proposal } from "./substitution";
it("bounds exploration and preserves conservation across 32 synthetic splits", () => {
  for (let i = 1; i <= 32; i++) {
    const x = fixture();
    x.graph.quantity = 50 + i;
    const s = settings.parse({ budget: 9, depth: 2 });
    const g = generate(x, s);
    expect(g.choices.length).toBeLessThanOrEqual(9);
    expect(new Set(g.choices.map(canonical)).size).toBe(g.choices.length);
    for (const a of g.choices) expect(a.parts.reduce((v, p) => v + p.count, 0)).toBe(50 + i);
  }
});
it("rejects graph amplification, invalid scores and active content", () => {
  const x = fixture();
  x.options = Array(1001).fill(x.options[0]);
  expect(() => find(x, {}, JSON.stringify)).toThrow();
  for (const w of [
    { ...balanced, cost: -1 },
    { ...balanced, preferred: Infinity },
    Object.fromEntries(Object.keys(balanced).map((k) => [k, 0])),
  ])
    expect(settings.safeParse({ weights: w }).success).toBe(false);
  expect(
    proposal.safeParse({
      schema: 1,
      kind: "process",
      from: "A",
      to: "<img>",
      process: "Machine",
      approval: false,
      extra: 0,
      attributes: {},
      validThrough: "2027-02-03",
    }).success,
  ).toBe(false);
});
it("retains declared negatives in logistics proposals and never erases a failed deadline", () => {
  const x = fixture();
  x.options[0].terms.alternates = [
    {
      schema: 1,
      kind: "transport",
      from: "make",
      to: "express",
      process: "Manufacture",
      approval: false,
      attributes: { quality: true, certification: false },
      duration: 1,
      extra: 0,
      validThrough: x.day,
    },
  ];
  expect(find(x, { categories: ["transport"] }, JSON.stringify).report.rows[0].status).toBe("REJECTED");
  x.graph.deadline = 4;
  const a = find(x, { categories: ["specification"], extension: 1 }, JSON.stringify).report.rows[0];
  expect(a.status).toBe("REJECTED");
  expect(a.proposedTiming).toBe("PASS");
});

it("separates missing equipment from repeated identifiers and describes changed routes", () => {
  const x = fixture(true);
  for (const o of x.options) o.terms.resource = null;
  const r = find(x, { categories: ["coalition"] }, JSON.stringify).report;
  expect(r.baseline.risk).toMatchObject({ shared: 0, missing: 2 });
  const a = r.rows.find((y) => y.difference.participants === 1)!;
  expect(a.dependencies.added).toHaveLength(1);
  expect(a.dependencies.added[0].remote).toBe(true);
  expect(a.dependencies.removed[0].remote).toBe(false);
  expect(JSON.stringify(a.dependencies)).not.toContain("make.one");
});
it("recalculates coalition calendars without removing another task's scheduling conflict", () => {
  const x = fixture(true);
  x.options[2].terms.calendar = [0];
  x.options[0].terms.alternates = [
    {
      schema: 1,
      kind: "schedule",
      from: "make",
      to: "Fast",
      process: "Manufacture",
      validThrough: x.day,
      approval: false,
      attributes: { quality: true },
      duration: 2,
      extra: 0,
    },
  ];
  const row = find(x, { categories: ["schedule"] }, JSON.stringify).report.rows[0];
  expect(row.status).toBe("REJECTED");
  expect(row.why).toContain("No declared calendar slot");
  expect(x.options[0].terms.duration).toEqual([4, 4]);
});
