import { it, expect } from "vitest";
import { examples } from "../../demo/intent-examples";
import { compile } from "./compiler";

it("samples local compilation with synthetic input and an injected clock", () => {
  const measurements: number[] = [];
  for (let round = 0; round <= 100; round++) {
    for (const [, text] of examples) {
      const start = performance.now();
      const result = compile({ text, now: "2026-12-16T12:00:00.000Z", id: "benchmark" });
      if (round) measurements.push(performance.now() - start);
      expect(result.original).toBe(text);
    }
  }
  measurements.sort((a, b) => a - b);
  const percentile = (n: number) => measurements[Math.ceil(n * measurements.length) - 1].toFixed(3);
  console.info("600 compilations, median", percentile(0.5), "ms, p95", percentile(0.95), "ms");
});
