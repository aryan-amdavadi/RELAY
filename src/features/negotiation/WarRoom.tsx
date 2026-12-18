import type { View } from "../../server/negotiation/service";
import { axes, balanced, type Vector } from "../../domain/negotiation/contracts";
import { display } from "../../domain/pricing/money";
export function WarRoom({
  v,
  selected,
  apply,
  busy,
}: {
  v: View;
  selected: string[];
  apply: (a: Vector) => void;
  busy: boolean;
}) {
  const r = v.report,
    rows = r.rows.filter((a) => selected.includes(a.key)),
    money = (n: number | null) => display(n, r.baseline.terms.currency);
  return (
    <section className="panel block-pad">
      <p className="eyebrow">Internal comparison · unsent</p>
      <h2>Negotiation war room</h2>
      <p>
        Lower is better. Later balance days use a negative sign. Delivery uses days since 1970. Changing
        dimensions earn a share of the weight. Incomplete axes are omitted for everyone.
      </p>
      <label>
        Ranking focus
        <select
          disabled={busy}
          value={
            v.config.weights.cost === 50 && v.config.weights.delivery === 50
              ? "tradeoff"
              : (axes.find((k) => v.config.weights[k] === 100) ?? "")
          }
          onChange={(e) =>
            apply(
              e.target.value === "tradeoff"
                ? { cost: 50, delivery: 50, cash: 0, timing: 0, risk: 0, burden: 0, change: 0 }
                : e.target.value
                  ? (Object.fromEntries(axes.map((k) => [k, k === e.target.value ? 100 : 0])) as Vector)
                  : balanced,
            )
          }
        >
          <option value="">Balanced</option>
          <option value="tradeoff">Equal cost and delivery</option>
          {axes.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <p>{axes.map((k) => k + " " + v.config.weights[k]).join(" · ")}</p>
      <h3>Equivalent packages · MESO</h3>
      <p>
        {r.packages.reason} Tolerance {r.packages.tolerance} points.
      </p>
      {r.packages.set.map((key) => (
        <p key={key}>
          Option {1 + r.rows.findIndex((a) => a.key === key)} ·{" "}
          {r.rows.find((a) => a.key === key)?.family}
        </p>
      ))}
      {!rows.length && <p>Check up to three options for comparison.</p>}
      <div className="grid">
        {[r.baseline, ...rows].map(({ terms: t, cost: c }, i) => {
          const a = rows[i - 1];
          return (
            <article key={a?.key ?? "source"}>
              <h3>{a ? "Option " + (r.rows.indexOf(a) + 1) : "Original quotation"}</h3>
              <p className="money">
                {money(c.low)} – {money(c.high)}
              </p>
              <p>
                {t.quantity} {t.unit} · {money(c.unit)} effective per unit
              </p>
              <p>
                Advance {money(c.advance)} · Before delivery {money(c.before)} · Balance{" "}
                {c.days ?? "unknown"} days
              </p>
              <p>
                Present value {money(c.present)} · Exposure {money(c.exposure)}
              </p>
              <p>
                Arrival {t.window?.join(" to ") ?? "unknown"} ·{" "}
                {t.delivered ? "Delivered" : "Confirm freight"}
              </p>
              {c.trace
                .filter((f) => f.effect !== "BASE")
                .map((q, j) => (
                  <p key={j}>
                    {q.key} · {q.effect} · {money(q.high)}
                  </p>
                ))}
              {a && (
                <>
                  <p>
                    Saving {money(a.difference.saving)} · Break-even allowance{" "}
                    {money(a.difference.breakEvenExtra)}
                  </p>
                  <p>
                    {a.status} · {a.reasons.join(" · ")}
                  </p>
                  <p>
                    {a.plan.steps.length} concessions · {a.plan.remaining} left ·{" "}
                    {a.plan.approval ? "Review required" : "No approval requested"}
                  </p>
                  {a.simulation ? (
                    <p>
                      {a.simulation.scope} {a.simulation.before.status} → {a.simulation.after.status} ·{" "}
                      {a.simulation.after.usable ?? "Unknown"} usable · One-day disruption{" "}
                      {a.simulation.shock.status}
                    </p>
                  ) : (
                    <p>No operational change simulated</p>
                  )}
                  {a.score !== null && (
                    <>
                      <p>{a.score.toFixed(1)} preference points</p>
                      {a.gains.map((g) => (
                        <p key={g.axis}>
                          {g.axis} · {a.dimensions[g.axis]} · {g.points.toFixed(1)} points
                        </p>
                      ))}
                    </>
                  )}
                  {a.dominatedBy && (
                    <p>
                      Another eligible option is at least as good on all comparable dimensions and
                      improves one.
                    </p>
                  )}
                </>
              )}
            </article>
          );
        })}
      </div>
      <h3>Fallback comparison</h3>
      {r.plan && (
        <article>
          <h4>Reviewed plan · {r.plan.status}</h4>
          <p>
            Plan slack {r.plan.after?.slack ?? "unknown"} hours · {r.plan.scope.simulations} simulations
            · {r.plan.scope.termination}
          </p>
          {r.plan.stress.map((s, i) => (
            <p key={i}>
              {s.name} · {s.status} · usable units {s.metrics?.usable ?? "unknown"}
            </p>
          ))}
          {r.plan.gaps.map((g, i) => (
            <p key={i}>
              {g.cause} · review {g.target.join(", ")}
            </p>
          ))}
        </article>
      )}
      {r.batna.choices.map((b, i) => (
        <p key={i}>
          {b.kind} · {money(b.high)} · {b.quantity} units · {b.arrival?.join(" – ") ?? "Unknown arrival"}{" "}
          {"burden" in b &&
            " hours · " +
              b.burden.toFixed(1) +
              " change burden · " +
              b.transfers +
              " transfers · " +
              b.risk.oneDay +
              " one-day test · " +
              (b.frontier ? "Frontier" : b.status)}
        </p>
      ))}
      <p>Without agreement · no new purchase or capacity hold. Fulfillment remains unresolved.</p>
      <h3>Round history</h3>
      {!r.history.timeline.length && <p>No buyer-entered responses.</p>}
      {r.history.timeline.map((t, i) => (
        <article key={i}>
          <h4>
            Round {i + 1} · {t.reply.state}
          </h4>
          <p>
            {t.reply.origin} · {t.reply.guidance}
          </p>
          <p>
            Unit movement {money(t.movement)} · Target distance {money(t.distance)} · {t.spent}{" "}
            concessions recorded
          </p>
          <p>
            Open {t.reply.unresolved.join(", ") || "none"} · Conflicts{" "}
            {t.reply.conflicts.join(", ") || "none"} · {t.reply.evaluation.fail.join(" · ")}
          </p>
        </article>
      ))}
    </section>
  );
}
