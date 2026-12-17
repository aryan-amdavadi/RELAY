import { useState } from "react";
import type { Response } from "../../server/coalition/plans";
import { display } from "../../domain/pricing/money";
import { Inspector } from "./Inspector";
type Results = NonNullable<Response["result"]>;
export function Alternatives({
  result: r,
  currency,
  save,
  verify,
  busy,
}: {
  result: Results;
  currency: string;
  save: (p: Results["plans"][number]) => void;
  verify: (choices: string[]) => Promise<boolean>;
  busy: boolean;
}) {
  const [selected, pick] = useState<string[]>([]);
  const { coverage: c, counts } = r;
  const cards = r.plans.filter((p) => selected.includes(p.choice));
  return (
    <section className="panel block-pad">
      <h3>3 · Compare alternatives</h3>
      <p>
        {c.optimality} · {c.evaluated} evaluated · {c.states}/{c.limits.states} states · {c.pruned}{" "}
        pruned · {c.elapsedMs} ms · {c.termination}
      </p>
      <p>
        {counts.eligible} eligible · {counts.pareto} nondominated · {counts.pending} unresolved ·{" "}
        {counts.conflict} conflicts.
      </p>
      <p>
        Showing {r.plans.length} of {c.evaluated}. At most {c.limits.perTask} candidates per task,{" "}
        {c.limits.plans} plans and {c.limits.ms} ms. Compare up to three.
      </p>
      {!counts.eligible && (
        <strong>
          No confirmed plan in this search. Review evidence gaps or adjust the proposed steps.
        </strong>
      )}
      {r.plans.map((p, i) => (
        <label key={p.choice}>
          <input
            type="checkbox"
            checked={selected.includes(p.choice)}
            disabled={busy || (selected.length === 3 && !selected.includes(p.choice))}
            onChange={async (e) => {
              if (!e.target.checked) {
                pick(selected.filter((k) => k !== p.choice));
                return;
              }
              const next = [...selected, p.choice];
              if (await verify(next)) pick(next);
            }}
          />
          Plan {i + 1} · {p.status} · {p.frontier ? "Pareto · " : ""}
          {p.suppliers === 1 ? "Single supplier" : p.suppliers + " suppliers"} · {p.handoffs} transfers ·{" "}
          {display(p.cost.high, currency)} upper cost · {p.schedule.latest.day ?? "?"} days ·{" "}
          {p.issues.length} gaps
        </label>
      ))}
      <div className="alternatives">
        {cards.map((p) => (
          <div key={p.choice}>
            <button className="outline" disabled={busy} onClick={() => save(p)}>
              Save reviewed plan
            </button>
            <Inspector plan={p} currency={currency} />
          </div>
        ))}
      </div>
    </section>
  );
}
