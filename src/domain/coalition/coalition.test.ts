import { it, expect } from "vitest";
import { required, units, declaration } from "./model";
it("rounds BOM requirements up once with bounded exact quantities", () => {
  expect(required(150, 2, 9000)).toBe(334);
  for (const n of [75.5, 0, Infinity, Number.MAX_SAFE_INTEGER])
    expect(units.safeParse(n).success).toBe(false);
  expect(declaration.parse({}).parallel).toBeNull();
  expect(() => required(1000000, 4, 5000)).toThrow();
});

import { localDay, propose } from "./decompose";
import { buyer } from "../matching/contracts";
const demand = buyer.parse({
  product: "boxes",
  unit: "boxes",
  quantity: 150,
  destination: "Ahmedabad",
  arriveBy: "2026-12-29",
  currency: "INR",
  totalCeilingMinor: 4500000,
  ceilingOperator: "LTE",
});
const proposal = (config: unknown = {}) =>
  propose({ revision: 2, constraints: [] }, demand, config, "2026-12-17");
it("makes assembly explicit and preserves the confirmed order", () => {
  const g = proposal({ assembly: true, steps: ["Inspect", "Package"] });
  expect(g.tasks.map((t) => t.id)).toEqual(["lid", "base", "assembly", "inspect", "package"]);
  expect(g.deadline).toBe(12);
  expect(g.coordination).toBeNull();
  expect(localDay("2026-12-16T19:00:00Z", "Asia/Kolkata")).toBe("2026-12-17");
  expect(() => proposal({ budget: 8000000 })).toThrow();
});

import { topology } from "./graph";
it("conserves components and rejects dangling, cyclic and incompatible ports", () => {
  const g = proposal({ assembly: true, lidRatio: 2 });
  expect([...topology(g).need]).toEqual([
    ["assembly", 150],
    ["lid", 300],
    ["base", 150],
  ]);
  for (const patch of [{ from: "absent" }, { from: "assembly" }, { unit: "kg" }, { format: "wrong" }]) {
    const h = structuredClone(g);
    Object.assign(h.tasks[2].inputs[0], patch);
    expect(() => topology(h)).toThrow();
  }
  g.final = "lid";
  expect(() => topology(g)).toThrow();
});

import { sample, sampleGraph } from "./sample";
import { compatibility, included, seeds } from "./candidates";
const pair = () =>
  sampleGraph().tasks.map((t, i) => ({ candidate: sample(t, i ? "B" : "A"), count: 150 }));
it("never promotes a public product seed into a confirmed facility", () => {
  const t = sampleGraph().tasks[0];
  const [o] = seeds(
    t,
    {
      ref: "X",
      version: 1,
      name: "X",
      claims: [
        {
          process: "Print",
          products: ["boxes"],
          unit: "boxes",
          min: 1,
          max: 200,
          fresh: "CURRENT",
          support: "SUPPORTED",
          conditions: "",
          materials: [],
        },
      ],
    },
    "lab",
  );
  expect(compatibility(t, { candidate: o, count: 150 }, false).length).toBeGreaterThan(0);
  o.active = false;
  expect(included(o)).toBe(false);
});

import { links } from "./edges";
it("requires explicit movement even under one supplier", () => {
  const p = pair();
  p[1].candidate.supplier = "A";
  p[1].candidate.terms.handoff = null;
  expect(links(sampleGraph(), p).issues).toHaveLength(1);
  p[1].candidate.terms.facility = "A";
  expect(links(sampleGraph(), p).edges[0].remote).toBe(false);
});

import { allocate, conservation } from "./allocate";
it("enumerates each split once, enforcing both minimum and lot", () => {
  const t = sampleGraph(false).tasks[0],
    options = ["A", "B"].map((s) => sample(t, s));
  expect([...allocate(t, 5, options)].filter(Boolean)).toHaveLength(6);
  options[1].terms.lot = 10;
  options[0].terms.minimum = 60;
  for (const p of allocate(t, 150, options)) if (p) expect(conservation(t, 150, p)).toEqual([]);
});

import { resources, slot } from "./resources";
it("accounts for shared pools across suppliers and contiguous days", () => {
  const parts = pair();
  for (const p of parts) Object.assign(p.candidate.terms, { resource: "R", capacity: 200 });
  expect(resources(parts).issues[0].kind).toBe("conflict");
  expect(slot([0, 2, 3, 4], 0, 2)).toEqual({ start: 2, end: 4 });
  expect(slot([0, 2], 0, 2)).toBeNull();
});

import { instant } from "./sample";
import { costs } from "./cost";
it("counts transfer, explicit shared fees and deposits independently", () => {
  const g = sampleGraph(),
    p = pair();
  p[1].candidate.terms.handoff!.amount = 200;
  const f = { identity: "setup", scope: "all", amount: 300, currency: "INR", source: "statement" };
  expect(costs(g, p, links(g, p).edges, instant, [f, f]).low).toBe(4200500);
  p[0].count = 75;
  expect(costs(g, p, [], instant).high).toBeNull();
  expect(costs(g, p, [], "2028-01-01T00:00:00Z").low).toBeNull();
});

import { timeline } from "./time";
it("includes handoffs and last-mile time on the critical path", () => {
  const g = sampleGraph(),
    p = pair(),
    e = links(g, p).edges;
  expect(timeline(g, p, e).latest.day).toBe(10);
  p[1].candidate.terms.arrival = [2, 5];
  expect(timeline(g, p, e).issues[0].kind).toBe("unresolved");
  p[0].candidate.terms.setup = 3;
  expect(timeline(g, p, e).issues[0].kind).toBe("conflict");
});

import { evaluate, search } from "./search";
it("matches a direct small integer allocation oracle and reports truncation", () => {
  const g = sampleGraph(false);
  g.quantity = 6;
  const pool = ["x", "y"].map((s) => sample(g.tasks[0], s, 100, 3));
  const plans = search(g, pool, "lab", instant);
  expect(plans.coverage.complete).toBe(true);
  const direct = Array.from({ length: 7 }, (_, i) =>
    evaluate(
      g,
      pool.map((candidate, j) => ({ candidate, count: j ? 6 - i : i })).filter((p) => p.count),
      "lab",
      instant,
    ),
  );
  expect(plans.results.map((p) => p.key).sort()).toEqual(direct.map((p) => p.key).sort());
  expect(search(g, pool, "lab", instant, { states: 1 }).coverage.complete).toBe(false);
  expect(
    search(
      g,
      pool,
      "lab",
      instant,
      {},
      () => 0,
      () => true,
    ).coverage.termination,
  ).toBe("cancelled");
});

import { comparePlans } from "./frontier";
it("preserves tied single suppliers, excluding incomplete work from the frontier", () => {
  const g = sampleGraph(false);
  g.tasks[0].split = false;
  const pool = ["B", "A", "C"].map((s) => sample(g.tasks[0], s));
  pool[2].terms.accepts = null;
  pool[2].terms.capacity = null;
  const r = comparePlans(search(g, pool, "lab", instant).results, "Cost");
  expect(r.frontier.map((p) => p.assignments[0].supplier)).toEqual(["A", "B"]);
  expect(r.baseline).toHaveLength(2);
  expect(r.pending).toHaveLength(1);
});
