import { it, expect } from "vitest";
import { sample, sampleGraph, instant } from "./sample";
import { search, evaluate } from "./search";
import { comparePlans, dominates } from "./frontier";
import { required } from "./model";
function fixture() {
  const g = sampleGraph(false),
    pool = ["East", "West"].map((id) => sample(g.tasks[0], id, 1500, 75));
  const parts = pool.map((candidate) => ({ candidate, count: 75 }));
  return { g, pool, parts, run: () => evaluate(g, parts, "lab", instant) };
}
it("exhaustively matches independent one- or two-lot enumeration and prices for 24 demands", () => {
  for (let n = 2; n <= 25; n++) {
    const g = sampleGraph(false);
    g.quantity = n;
    const pool = [n, Math.floor(n / 2), Math.ceil(n / 2)].map((q, i) =>
      sample(g.tasks[0], "ABC"[i], i ? 100 + i : 500, q),
    );
    const expected: string[] = [];
    const prices: number[] = [];
    for (let a = 0; a <= n; a++)
      for (let b = 0; b <= n - a; b++) {
        const lots = [a, b, n - a - b];
        if (lots.every(Boolean)) continue;
        expected.push(lots.join());
        if (lots.every((x, i) => !x || x === pool[i].quantity))
          prices.push(lots.reduce((sum, x, i) => sum + (x ? pool[i].quote!.base! : 0), 0));
      }
    const run = (p: typeof pool) => search(g, p, "lab", instant, {}, () => 0);
    const r = run(pool),
      cmp = comparePlans(r.results, "Cost");
    expect(r.coverage.complete).toBe(true);
    expect(
      r.results
        .map((p) => pool.map((o) => p.assignments.find((x) => x.id === o.id)?.count ?? 0).join())
        .sort(),
    ).toEqual(expected.sort());
    expect(cmp.eligible.map((p) => p.cost.high)).toEqual(prices.sort((a, b) => a - b));
    expect(cmp.frontier.every((x) => !cmp.eligible.some((y) => dominates(y, x)))).toBe(true);
    expect(run(pool.slice().reverse()).results.map((p) => p.key)).toEqual(r.results.map((p) => p.key));
  }
});
it("never counts independent arrivals as consolidated", () => {
  const { g, run } = fixture();
  g.singleArrival = true;
  expect(run().status).toBe("unresolved");
});
it("serializes competing slots despite claimed parallelism", () => {
  const { pool, run } = fixture();
  pool[0].terms.resource = pool[1].terms.resource;
  const { rows } = run().schedule.latest;
  expect(rows[1].start).toBeGreaterThanOrEqual(rows[0].end);
});
it("treats exclusive and inclusive limits monotonically", () => {
  const { g, run } = fixture();
  for (const op of ["LT", "LTE"] as const) {
    g.operator = op;
    for (let n = 2995; n <= 3005; n++) {
      g.budget = n;
      expect(run().status).toBe(n > 3000 || (n === 3000 && op === "LTE") ? "eligible" : "conflict");
    }
  }
});
it("rounds required inputs up even for a single lost basis point", () =>
  expect(required(10000, 1, 9999)).toBe(10002));
it("does not promise arrival with a gap in working days", () => {
  const { pool, run } = fixture();
  pool[0].terms.calendar = [0, 1, 3, 4];
  expect(run().status).toBe("conflict");
});
it("retains conflict precedence with uncertain charges", () => {
  const { pool, run } = fixture();
  pool[0].quote = null;
  pool[1].terms.split = false;
  expect(run().status).toBe("conflict");
});
it("rejects contradictory shared fees", () => {
  const { parts, g } = fixture(),
    f = { scope: "x", source: "y", identity: "tool", amount: 200, currency: "INR" };
  expect(evaluate(g, parts, "lab", instant, [f, { ...f, amount: 300 }]).status).toBe("unresolved");
});
it("rejects evidence from a different graph", () => {
  const { pool, run } = fixture();
  pool[0].scope = "other";
  expect(run).toThrow(/scope/);
});
it("refuses unknown yield and unconfirmed conditions", () => {
  const { pool, run } = fixture();
  pool[0].terms.yieldBps = null;
  expect(run().status).toBe("unresolved");
  pool[0].terms.yieldBps = 10000;
  pool[1].conditional = true;
  expect(run().status).toBe("unresolved");
});

it("keeps whole-supplier baselines visible before large split branches without duplicate results", () => {
  const g = sampleGraph(),
    options = g.tasks.flatMap((t) => ["A", "B"].map((s) => sample(t, s)));
  const { results, coverage } = search(g, options, "lab", instant, { plans: 2 });
  expect(coverage.complete).toBe(false);
  expect(comparePlans(results, "Cost").baseline).toHaveLength(2);
  for (const t of g.tasks) t.split = false;
  const full = search(g, options, "lab", instant);
  expect(full.coverage.complete).toBe(true);
  expect(full.results).toHaveLength(4);
  expect(new Set(full.results.map((p) => p.key)).size).toBe(4);
});
it("retains a proven budget failure when another nonnegative lot is unknown", () => {
  const { g, pool, run } = fixture();
  g.budget = 1200;
  pool[1].quote = null;
  expect(run().status).toBe("conflict");
});
