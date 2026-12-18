import assert from "node:assert/strict";
import { cpus, totalmem } from "node:os";
import { fixture } from "../src/domain/alternatives/fixture";
import { sample } from "../src/domain/coalition/sample";
import { settings } from "../src/domain/alternatives/contracts";
import { find } from "../src/domain/alternatives/find";
import { generate } from "../src/domain/alternatives/generate";
import { discover } from "../src/domain/alternatives/supply";
import { assess } from "../src/domain/alternatives/evaluate";
import { replay } from "../src/domain/alternatives/replay";
import { rank } from "../src/domain/alternatives/rank";
import { scenario } from "../src/domain/simulation/model";
import { fingerprint } from "../src/server/intelligence/dna";
import { reviewed } from "../tests/integration/reviewed";
import { run } from "../tests/integration/helpers";
import { alternatives } from "../src/server/alternatives/service";
import { close } from "../src/server/db";
const emit = (workload: string, result: object) =>
  console.log(JSON.stringify({ alternatives: { workload, ...result } }));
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
  for (const n of [10, 100, 1000]) {
    const x = fixture();
    const task = x.graph.tasks[0];
    x.options = Array.from({ length: n }, (_, i) =>
      sample(task, "s" + String(i).padStart(4, "0"), 1000000 + i * 100),
    );
    x.parts = [{ candidate: x.options[0], count: 150 }];
    const config = settings.parse({ budget: 24, limit: 12, depth: 2, categories: ["supplier"] });
    const y = find(x, config, fingerprint);
    assert.equal(y.report.scope.evaluated, Math.min(n - 1, 23));
    const generated = generate(x, config);
    const assessed = generated.choices.map((a) => assess(x, config, a));
    await measure("pool" + n, () => discover(x, config));
    await measure("generate" + n, () => generate(x, config));
    await measure("checks" + n, () => generated.choices.map((a) => assess(x, config, a)));
    await measure("simulation" + n, () => assessed.map((a) => replay(a, [])));
    await measure("rank" + n, () => rank(y.report.rows, config.weights), {
      ranked: y.report.rows.length,
    });
    await measure("finder" + n, () => find(x, config, fingerprint), y.report.scope);
  }
  const x = fixture(true);
  for (const o of x.options)
    o.terms.alternates = (["material", "process", "schedule"] as const).map((kind) => ({
      schema: 1,
      kind,
      from: kind === "material" ? o.spec : kind === "process" ? o.process : o.task,
      to: kind + " B",
      process: o.process,
      validThrough: "2027-01-01",
      approval: false,
      attributes: { quality: true },
      duration: 3,
      extra: 500,
    }));
  x.cases = [scenario.parse({ reject: 1 }), scenario.parse({ added: [50000, 50000] })];
  const mixed = settings.parse({ extension: 1, budget: 48, depth: 3 });
  const test = () => find(x, mixed, fingerprint);
  const y = test();
  assert.equal(y.report.scope.termination, "EXHAUSTED");
  assert([...y.choices.values()].some((a) => a.parts.length > 2));
  assert([...y.choices.values()].some((a) => a.edits.length > 0));
  await measure("mixed", test, y.report.scope);
  await measure("cancel", () => {
    let n = 0;
    const r = find(x, mixed, fingerprint, () => ++n >= 12);
    assert.equal(r.report.scope.termination, "CANCELLED");
    assert.equal(r.report.rows.length, 0);
    return r;
  });
  const { a, ref, cleanup } = await reviewed();
  try {
    const { stamp } = await run(a, (c) => alternatives(c, { source: ref, operation: "open" }));
    await measure("workspace", () =>
      run(a, (c) =>
        alternatives(c, {
          operation: "run",
          source: ref,
          config: { categories: ["specification"], extension: 2 },
          stamp,
        }),
      ),
    );
  } finally {
    await cleanup();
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
