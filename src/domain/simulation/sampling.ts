import { z } from "zod";
import { aggregate } from "./batch";
import { scenario, type Model } from "./model";
import { outcome } from "./outcome";
import { overlay } from "./scenario";
import { unique } from "../coalition/model";
export function sampleSet(m: Model, raw: unknown, seed: number, trials: number) {
  const cases = z
    .array(scenario)
    .min(1)
    .max(32)
    .parse(raw)
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  unique(cases.map((s) => s.name));
  z.int().min(1).max(10000).parse(trials);
  let state = z.int().positive().max(0xffffffff).parse(seed);
  const points = cases.map((s) => ({ weight: s.weight, result: outcome(overlay(m, s)) })),
    exact = aggregate(points);
  // xorshift32 has 2^32 - 1 nonzero states. Reject the incomplete last bucket.
  const n = exact.totalWeight,
    limit = Math.floor(0xffffffff / n) * n;
  const draws: typeof points = [];
  for (let i = 0; i < trials; i++) {
    do {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
    } while (state > limit);
    let slot = (state - 1) % n;
    const item = points.find((p) => (slot -= p.weight) < 0)!;
    draws.push({ weight: 1, result: item.result });
  }
  const sampled = aggregate(draws);
  return {
    seed,
    trials,
    algorithm: "xorshift32-v1",
    cases,
    exact,
    sampled,
    diagnostics: [10, 100, 1000, 10000]
      .filter((n) => n <= trials)
      .map((n) => ({
        n,
        conflict: aggregate(draws.slice(0, n)).counts.CONFLICT / n,
        reference: exact.weightByStatus.CONFLICT / exact.totalWeight,
      })),
  };
}
