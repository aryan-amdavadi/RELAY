// Isolated synthetic data for local evaluation only.
import { sample, sampleGraph, instant } from "../coalition/sample";
import type { Study } from "./contracts";
export function fixture(serial = false): Study {
  const graph = sampleGraph(serial);
  const options = graph.tasks.flatMap((t) => ["one", "two"].map((id) => sample(t, id)));
  return {
    graph,
    options,
    parts: options.filter((o) => o.supplier === "one").map((candidate) => ({ candidate, count: 150 })),
    scope: "lab",
    stamp: "fixture",
    asOf: instant,
    zone: "Asia/Kolkata",
    day: instant.slice(0, 10),
    cases: [],
    truncated: false,
  };
}
