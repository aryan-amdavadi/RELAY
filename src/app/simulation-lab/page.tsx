"use client";
import { useState } from "react";
import { gift } from "@/domain/simulation/gift";
import { execute } from "@/domain/simulation/run";
import { sampleSet } from "@/domain/simulation/sampling";
import { sensitivity } from "@/domain/simulation/sensitivity";
import { Timeline } from "@/features/simulation/Timeline";
import "@/features/simulation/simulation.css";
const population = [
  { name: "On schedule", weight: 95 },
  { name: "Inspection hold", weight: 5, changes: [{ task: "inspect", extra: 1 }] },
];
export default function Lab() {
  const [config, apply] = useState({ seed: 497, trials: 1000, delay: 1, art: 0, period: 96, tail: 5 });
  const m = gift();
  m.tasks.at(-1)!.pickup = config.period;
  const scenario = {
    name: "Stress",
    changes: [
      { task: "inspect", extra: config.delay },
      { task: "art", delay: config.art },
    ],
  };
  const test = sampleSet(
    m,
    [
      { ...population[0], weight: 100 - config.tail },
      { ...population[1], weight: config.tail, changes: scenario.changes },
    ],
    config.seed,
    config.trials,
  );
  const threshold = sensitivity(m, "art", 96);
  return (
    <main className="simulation" style={{ maxWidth: 1140, padding: "3rem 1rem", margin: "auto" }}>
      <header>
        <p className="eyebrow">Synthetic lab · Local only</p>
        <h1>One hour at the pickup cutoff</h1>
        <p>
          150 personalized rigid gift boxes for Ahmedabad · ₹45,000 inclusive · 288 hours from 17
          December 2026 at 09:00 Asia/Kolkata. Continuous calendar. No reservations.
        </p>
      </header>
      <form
        className="panel block-pad"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const n = (k: string) => Number(f.get(k));
          apply({
            seed: n("seed"),
            trials: n("trials"),
            delay: n("delay"),
            art: n("art"),
            period: n("period"),
            tail: n("tail"),
          });
        }}
      >
        <div className="grid10">
          {(["delay", "art", "period", "tail", "seed", "trials"] as const).map((k, i) => (
            <label key={k}>
              {
                [
                  "Extra inspection hours",
                  "Artwork delay hours",
                  "Pickup interval hours",
                  "Joint stress weight out of 100",
                  "Seed",
                  "Trials",
                ][i]
              }
              <input
                type="number"
                name={k}
                required
                min={i < 2 ? 0 : 1}
                max={[240, 240, 240, 99, 4294967295, 10000][i]}
                defaultValue={config[k]}
              />
            </label>
          ))}
        </div>
        <button className="solid">Replay synthetic set</button>
      </form>
      <div className="grid10">
        <Timeline title="Baseline" m={m} result={execute(m)} />
        <Timeline title="Stress" m={m} result={execute(m, scenario)} />
      </div>
      <section aria-live="polite">
        <h2>Finite population · {test.algorithm}</h2>
        <p>
          Unchanged weight {100 - config.tail} · joint artwork and inspection change weight {config.tail}
          . These weights describe this set only. No supplier success rate is inferred.
        </p>
        <p>
          Artwork precedence float {threshold.float} h. First observed arrival change at{" "}
          {threshold.firstImpact ?? "no tested"} h of delay across 0–96 h.
        </p>
        {[test.exact, test.sampled].map((x, i) => (
          <p key={i}>
            {i ? "Sampled" : "Exact"} · {x.failures.late} late out of {x.totalWeight} weight · shipment
            p50 {x.p50H ?? "unknown"} h · p95 {x.p95H ?? "unknown"} h
          </p>
        ))}
        <p>
          Seed {test.seed} · {test.trials} draws
        </p>
        {test.diagnostics.map((d) => (
          <p key={d.n}>
            {d.n} trials · conflict share {d.conflict} · exact {d.reference}
          </p>
        ))}
      </section>
    </main>
  );
}
