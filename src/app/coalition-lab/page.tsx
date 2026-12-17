"use client";
import { useState } from "react";
import { sampleGraph, sample, instant } from "@/domain/coalition/sample";
import { search } from "@/domain/coalition/search";
import { comparePlans } from "@/domain/coalition/frontier";
import { Inspector } from "@/features/coalition/Inspector";
import "@/features/coalition/coalition.css";
const examples = ["Serial production", "Two equal lots", "Unknown transfer", "Shared bottleneck"];
export default function Lab() {
  const [index, choose] = useState(0);
  const g = sampleGraph(index !== 1);
  const pool =
    index === 1
      ? ["Coral", "Slate"].map((s) => sample(g.tasks[0], s, 1200000, 75))
      : g.tasks.map((t, i) => sample(t, i ? "Slate" : "Coral"));
  for (const t of g.tasks) t.split = index === 1;
  if (index === 1)
    for (const o of pool) {
      o.terms.maximum = o.terms.minimum = 75;
    }
  if (index === 2) pool[1].terms.handoff = null;
  if (index === 3)
    for (const o of pool) {
      o.terms.resource = "Shared";
      o.terms.capacity = 200;
    }
  const r = search(g, pool, "lab", instant, {}, () => 0);
  const { eligible, pending, conflicts } = comparePlans(r.results, "Cost");
  return (
    <main style={{ maxWidth: 980, margin: "auto", padding: "5vw 16px" }} className="coalition">
      <header>
        <p className="eyebrow">Synthetic laboratory · Fictional suppliers</p>
        <h1>How a coalition works</h1>
        <p>
          150 boxes · ₹45,000 ceiling · 12 days to Ahmedabad. Explore fixed examples offline. Nothing is
          saved or sent.
        </p>
      </header>
      <label>
        Scenario
        <select value={index} onChange={(e) => choose(Number(e.target.value))}>
          {examples.map((x, i) => (
            <option value={i} key={x}>
              {x}
            </option>
          ))}
        </select>
      </label>
      <p>
        {g.tasks.map((t) => t.process).join(" → ")} · {r.coverage.states} states ·{" "}
        {r.coverage.termination} · {eligible.length} eligible
      </p>
      {[...eligible, ...pending, ...conflicts].map((p) => (
        <Inspector key={p.key} plan={p} currency="INR" />
      ))}
    </main>
  );
}
