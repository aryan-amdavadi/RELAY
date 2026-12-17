import assert from "node:assert/strict";
import { cpus, platform, arch, totalmem } from "node:os";
import { sample, sampleGraph, instant } from "../src/domain/coalition/sample";
import { search, limits } from "../src/domain/coalition/search";
import { comparePlans } from "../src/domain/coalition/frontier";
const cpu = cpus();
for (const size of [10, 100, 1000]) {
  const g = sampleGraph();
  for (const t of g.tasks) t.split = false;
  const pool = Array.from({ length: size }, (_, i) =>
    sample(g.tasks[i % 2], String(i).padStart(4, "0"), 1800000 + i),
  );
  const times: number[] = [],
    states = new Set<number>(),
    reasons = new Set<string>(),
    evaluated = new Set<number>();
  for (let i = -3; i < 20; i++) {
    const start = performance.now();
    const { coverage, results } = search(g, pool, "lab", instant);
    const r = comparePlans(results, "Cost");
    const elapsed = performance.now() - start;
    assert.equal(r.eligible.length, results.length);
    assert.equal(coverage.complete, size === 10);
    if (i >= 0) {
      times.push(elapsed);
      states.add(coverage.states);
      evaluated.add(coverage.evaluated);
      reasons.add(coverage.termination);
    }
  }
  times.sort((a, b) => a - b);
  console.log(
    JSON.stringify({
      coalition: {
        size,
        tasks: g.tasks.length,
        edges: 1,
        states: [...states],
        evaluated: [...evaluated],
        termination: [...reasons],
        limits: limits.parse({}),
        queries: 0,
        warmup: 3,
        samples: times.length,
        medianMs: +((times[9] + times[10]) / 2).toFixed(3),
        p95Ms: +times[18].toFixed(3),
        node: process.version,
        platform: platform(),
        arch: arch(),
        cpu: cpu[0].model,
        cores: cpu.length,
        gb: Math.round(totalmem() / 2 ** 30),
      },
    }),
  );
}
