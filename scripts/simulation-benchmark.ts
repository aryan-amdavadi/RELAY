import assert from "node:assert/strict";
import { cpus, totalmem } from "node:os";
import { run } from "../tests/integration/helpers";
import { reviewed } from "../tests/integration/reviewed";
import { close } from "../src/server/db";
import { resolve } from "../src/server/simulation/source";
import { simulate } from "../src/server/simulation/service";
import { project } from "../src/domain/simulation/projection";
import { gift } from "../src/domain/simulation/gift";
import { task } from "../src/domain/simulation/model";
import { execute, batch } from "../src/domain/simulation/run";
const emit = (data: object) => console.log(JSON.stringify({ simulation: data }));
let queries = 0;
const round = (n: number) => +n.toFixed(3);
async function measure<T>(label: string, work: () => T | Promise<T>, samples = 20) {
  const times: number[] = [];
  let cold = 0,
    peak = 0,
    calls = 0;
  for (let i = -2; i < samples; i++) {
    const heap = process.memoryUsage().heapUsed;
    queries = 0;
    const start = performance.now();
    const result = await work();
    const ms = performance.now() - start;
    assert(result);
    peak = Math.max(peak, process.memoryUsage().heapUsed - heap);
    calls = Math.max(calls, queries);
    if (i === -2) cold = ms;
    if (i >= 0) times.push(ms);
  }
  times.sort((a, b) => a - b);
  emit({
    label,
    samples,
    warmup: 2,
    firstMs: round(cold),
    medianMs: round((times[Math.floor((samples - 1) / 2)] + times[Math.floor(samples / 2)]) / 2),
    p95Ms: round(times[Math.ceil(samples * 0.95) - 1]),
    maxHeapDeltaBytes: peak,
    queries: calls,
  });
}
function graph(count: number) {
  const m = gift();
  const jobs = Array.from({ length: count - 1 }, (_, i) =>
    task.parse({
      id: "t" + i,
      rank: i,
      stage: "stage" + i,
      units: 50,
      resource: "press" + (i % 2),
      after: i < 3 ? [] : ["t" + (i - 3)],
      duration: 1,
    }),
  );
  m.tasks = [
    ...jobs,
    task.parse({
      id: "ship",
      kind: "delivery",
      stage: "delivery",
      units: 150,
      after: jobs.slice(-3).map((t) => t.id),
      resource: "vehicle",
      duration: 3,
    }),
  ];
  return m;
}
async function main() {
  assert.equal(process.env.RELAY_TARGET, "test");
  assert.equal(process.env.RELAY_AI_ENABLED, "false");
  const { a, ref, cleanup } = await reviewed();
  try {
    await run(a, async (c) => {
      const db = c.db;
      emit({
        node: process.version,
        platform: process.platform,
        arch: process.arch,
        cpu: cpus()[0]?.model,
        cores: cpus().length,
        ramGiB: Math.round(totalmem() / 2 ** 30),
        pg: (await db.query("show server_version")).rows[0].server_version,
      });
      c.db = new Proxy(db, {
        get(t, k) {
          if (k === "query")
            return (...args: unknown[]) => {
              queries++;
              return Reflect.apply(t.query, t, args);
            };
          return Reflect.get(t, k);
        },
      });
      await measure("resolve+project", async () => project(await resolve(c, ref)));
      const report = await simulate(c, { ...ref, operation: "open" });
      const request = {
        ...ref,
        operation: "run",
        stamp: report.stamp,
        cases: Array.from({ length: 8 }, (_, i) => ({
          changes: [{ task: report.source.tasks[0].id, delay: 24 * i }],
        })),
      };
      await measure("protected8", () => simulate(c, request));
      const result = await simulate(c, request);
      emit({ tasks: report.source.tasks.length, bytes8: Buffer.byteLength(JSON.stringify(result)) });
      await measure("serialize8", () => JSON.stringify(result));
    });
  } finally {
    await cleanup();
  }
  for (const n of [10, 50, 100]) {
    const m = graph(n),
      r = execute(m);
    assert("trace" in r && r.status === "WITHIN_MODEL" && r.events === n * 2 && r.usable === 150);
    emit({
      tasks: n,
      events: r.events,
      trace: r.trace.length,
      bytes: Buffer.byteLength(JSON.stringify(r)),
    });
    await measure("replay" + n, () => execute(m));
  }
  const m = graph(10);
  for (const n of [1, 100, 1000]) {
    const scenarios = Array.from({ length: n }, (_, i) => ({
      name: "shock " + i,
      changes: [{ task: "t0", delay: i % 320 }],
    }));
    await measure(
      "batch" + n,
      () => {
        const r = batch(m, scenarios);
        assert.equal(r.evaluated, n);
        return r;
      },
      n === 1000 ? 7 : 20,
    );
    if (n === 1000) {
      let calls = 0;
      const start = performance.now();
      const cancelled = batch(m, scenarios, () => ++calls > 30);
      assert.equal(cancelled.complete, false);
      assert.equal(cancelled.p95H, null);
      assert.equal(cancelled.total, n);
      emit({ cancelMs: round(performance.now() - start), evaluated: cancelled.evaluated, total: n });
    }
  }
}
process.exitCode = 1;
main()
  .finally(close)
  .then(() => {
    process.exitCode = 0;
  })
  .catch((e) => console.error("Error:", e.constructor.name));
