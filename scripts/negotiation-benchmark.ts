import assert from "node:assert/strict";
import { cpus, totalmem } from "node:os";
import { example } from "../src/domain/pricing/example";
import { policy } from "../src/domain/negotiation/contracts";
import { normalize } from "../src/domain/negotiation/normalize";
import { prices } from "../src/domain/negotiation/prices";
import { negotiate } from "../src/domain/negotiation/negotiate";
import { rank } from "../src/domain/negotiation/rank";
import { search } from "../src/domain/negotiation/search";
import { evaluate } from "../src/domain/negotiation/evaluate";
import { replay } from "../src/domain/negotiation/replay";
import { equivalent } from "../src/domain/negotiation/meso";
import { draft } from "../src/domain/negotiation/draft";
import { record } from "../src/domain/negotiation/rounds";
import { context } from "../src/server/negotiation/alternatives";
import { negotiation } from "../src/server/negotiation/service";
import { commercial } from "../tests/integration/negotiation-fixture";
import { fingerprint } from "../src/server/intelligence/dna";
import { run } from "../tests/integration/helpers";
import { close } from "../src/server/db";
const emit = (workload: string, result: object) =>
  console.log(JSON.stringify({ negotiation: { workload, ...result } }));
async function measure(workload: string, fn: () => unknown, meta: object = {}) {
  const times: number[] = [];
  let heap = 0;
  for (let i = -2; i < 20; i++) {
    const memory = process.memoryUsage().heapUsed,
      start = performance.now();
    const r = await fn();
    const elapsed = performance.now() - start;
    assert(r);
    heap = Math.max(heap, process.memoryUsage().heapUsed - memory);
    if (i >= 0) times.push(elapsed);
  }
  times.sort((a, b) => a - b);
  emit(workload, {
    ...meta,
    warmup: 2,
    n: 20,
    median: +((times[9] + times[10]) / 2).toFixed(3),
    p95: +times[18].toFixed(3),
    heap,
  });
}
async function main() {
  assert.equal(process.env.RELAY_TARGET, "test");
  emit("environment", {
    node: process.version,
    platform: process.platform,
    cpu: cpus()[0].model,
    ram: totalmem(),
    cores: cpus().length,
  });

  const input = example(),
    x = normalize(input),
    stamp = "synthetic";
  const s = { input, others: [], entries: [], stamp },
    p = policy.parse({ allow: ["unit"], request: { unit: 24500 } });
  const mixed = policy.parse({
    allow: [
      "unit",
      "quantity",
      "days",
      "deposit",
      "shift",
      "freight",
      "tooling",
      "packaging",
      "inspection",
      "warranty",
    ],
    request: {
      unit: 24500,
      quantity: 160,
      days: 30,
      deposit: 25000,
      shift: -1,
      freight: true,
      tooling: true,
      packaging: true,
      inspection: true,
      warranty: 365,
    },
    concessions: 5,
    budget: 32,
    simulations: 96,
  });
  for (const n of [10, 100, 1000]) {
    const others = Array.from({ length: n }, (_, i) => example({ unitMinor: 23000 + i }));
    const normalized = others.map(normalize);
    assert.equal(prices(x, normalized).n, n);
    await measure("normalize" + n, () => others.map(normalize));
    await measure("prices" + n, () => prices(x, normalized));
    const all = () => negotiate({ ...s, others }, p, fingerprint);
    await measure("fallback" + n, all, all().scope);
  }
  const single = () => negotiate(s, p, fingerprint);
  await measure("single", single, single().scope);
  const multi = () => negotiate(s, mixed, fingerprint);
  const a = multi();
  assert.equal(a.scope.termination, "EXHAUSTED");
  assert(a.scope.simulations > 0);
  const menu = search(x, mixed, stamp, fingerprint);
  await measure("generate", () => search(x, mixed, stamp, fingerprint), {
    candidates: menu.items.length,
  });
  await measure("constraints", () => menu.items.map((c) => evaluate(x, mixed, c.change)));
  const change = evaluate(x, mixed, { shift: -1 });
  await measure("simulation", () => replay(x, change));
  await measure("multi", multi, a.scope);
  await measure("rank", () => rank(a.rows, mixed.weights), { retained: a.rows.length });
  const eq = negotiate(
    s,
    {
      allow: ["unit", "shift"],
      request: { unit: 24500, shift: -1 },
      depth: 1,
      weights: { cost: 50, delivery: 50, cash: 0, burden: 0, risk: 0, change: 0, timing: 0 },
    },
    fingerprint,
  );
  assert.equal(eq.packages.set.length, 2);
  await measure("equivalence", () => equivalent(eq.rows, 3));
  await measure("draft", () => draft(eq, eq.packages.set));
  const entry = record.parse({
    schema: 1,
    source: { brief: crypto.randomUUID(), inquiry: crypto.randomUUID(), revision: 1, number: 1 },
    action: "response",
    config: p,
    selected: [a.rows[0].key],
    choice: a.rows[0].key,
    proposal: p.request,
    answer: { state: "changed", terms: { unit: 26000 } },
    signature: fingerprint(input),
    results: [],
    parent: 0,
    conceded: 0,
  });
  await measure("rounds10", () =>
    negotiate(
      { ...s, entries: Array.from({ length: 10 }, (_, parent) => ({ ...entry, parent })) },
      { ...p, rounds: 20 },
      fingerprint,
    ),
  );
  await measure("cancel", () => {
    let i = 0;
    const r = negotiate(s, mixed, fingerprint, () => ++i >= 8);
    assert.equal(r.scope.termination, "CANCELLED");
    assert.equal(r.rows.length, 0);
    return r;
  });
  const ladder = policy.parse({
    ...mixed,
    request: { ...mixed.request, shift: 1 },
    concessions: 20,
    rounds: 20,
    depth: 6,
    budget: 128,
    simulations: 128,
  });
  const prior = Array.from({ length: 10 }, (_, parent) => ({
    ...entry,
    parent,
    config: ladder,
    proposal: { unit: 24500, quantity: 160, deposit: 25000 },
    conceded: 2,
  }));
  const stress = () => negotiate({ ...s, entries: prior }, ladder, fingerprint);
  const exhausted = stress();
  assert.equal(exhausted.history.remaining, 0);
  assert.equal(exhausted.scope.termination, "EXHAUSTED");
  await measure("concessions20", stress, { ...exhausted.scope, spent: exhausted.history.spent });
  const t = await commercial(true);
  try {
    const source = t.ref;
    await measure("authorizedSource", () => run(t.a, (c) => context(c, source)));
    const { stamp, session } = await run(t.a, (c) => negotiation(c, { operation: "open", source }));
    await measure("workspace", () =>
      run(t.a, (c) => negotiation(c, { operation: "run", source, stamp, session, config: p })),
    );
  } finally {
    await t.cleanup();
  }
}
process.exitCode = 1;
main()
  .finally(close)
  .then(() => {
    process.exitCode = 0;
  })
  .catch((e) =>
    console.error("Error:", e instanceof assert.AssertionError ? e.message : e.constructor.name),
  );
