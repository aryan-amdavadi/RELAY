import type { View } from "../../server/alternatives/service";
import { balanced, objectives, type Settings } from "../../domain/alternatives/contracts";
import { display } from "../../domain/pricing/money";
export function Compare({
  v,
  selected,
  busy,
  apply,
}: {
  v: View;
  selected: string[];
  busy: boolean;
  apply: (w: Settings["weights"]) => void;
}) {
  const r = v.report!;
  const rows = r.rows.filter((a) => selected.includes(a.key));
  const m = v.summary;
  const presets = ["Balanced", "Minimum change", "Cost", "Delivery", "Exposure", "Robustness"];
  return (
    <section className="panel block-pad">
      <h2>Compare shortlisted options</h2>
      <p>
        Pareto options come first. Lower values are better on every dimension. Each changing dimension
        contributes its share of the selected weight. Fixed dimensions add zero. Scores describe
        trade-offs within this search.
      </p>
      <label>
        Ranking preference
        <select
          value={
            presets.find((_, i) =>
              i === 0
                ? objectives.every((k) => balanced[k] === v.config.weights[k])
                : v.config.weights[
                    (["change", "cost", "delivery", "exposure", "robustness"] as const)[i - 1]
                  ] === 100,
            ) ?? "Balanced"
          }
          disabled={busy}
          onChange={(e) => {
            const i = presets.indexOf(e.target.value);
            const chosen = ["", "change", "cost", "delivery", "exposure", "robustness"][i];
            apply(
              i === 0
                ? balanced
                : (Object.fromEntries(
                    objectives.map((k) => [k, k === chosen ? 100 : 0]),
                  ) as Settings["weights"]),
            );
          }}
        >
          {presets.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <p>{objectives.map((k) => k + " " + v.config.weights[k]).join(" · ")}</p>
      {!rows.length && <p>Shortlist up to three options for a comparison with the source.</p>}
      <div className="grid">
        {[r.baseline, ...rows].map((a, i) => {
          const row = rows[i - 1],
            p = a.after;
          return (
            <div key={row?.key ?? "source"}>
              <h3>{row ? "Option " + (r.rows.indexOf(row) + 1) : "Reviewed source"}</h3>
              <p>
                {a.status} · {a.suppliers} suppliers · {a.transfers} remote transfers
              </p>
              <p>
                {p?.usable ?? "Unknown"} / {m.quantity} usable · {p?.time ?? "Unconfirmed"} delivery ·{" "}
                {p?.completion ?? "Unknown"} h
              </p>
              <p>
                {p?.cost.map((n) => (n == null ? "Open" : display(n, m.currency))).join(" – ") ??
                  "Unconfirmed"}
              </p>
              <p>
                {p?.waits ?? "Unknown"} queues · {p?.pickups ?? "Unknown"} missed pickups ·{" "}
                {p?.path.join(" → ")}
              </p>
              <p>
                {a.risk.shared} repeated resource references · {a.risk.missing} missing ·{" "}
                {a.risk.saturated} saturated pools · largest share of task units{" "}
                {Math.round(a.risk.concentration * 100)}%
              </p>
              <p>
                Delivery slack · {p?.slack == null ? "Unknown" : p.slack + " h"} · One-day release delay
                · {a.risk.oneDay}
              </p>
              <p>Carrier independence is unknown.</p>
              {row && (
                <>
                  <p>
                    {row.difference.hours ?? "Unknown"} h change · {row.difference.high ?? "Unknown"}{" "}
                    minor units change in upper cost
                  </p>
                  <p>
                    {row.difference.participants} participants changed · {row.difference.added} new
                    dependencies · {row.difference.removed} removed
                  </p>
                  {(["added", "removed"] as const).map((k) =>
                    row.dependencies[k].map((edge, j) => (
                      <p key={k + j}>
                        {k} · {edge.from} → {edge.to} · {edge.remote ? "Transfer" : "On site"}
                      </p>
                    )),
                  )}
                  <p>{row.why.join(" · ") || "All modeled checks passed"}</p>
                  {row.change.proposals.map((v, i) => (
                    <p key={i}>
                      {v.kind} · {v.from} → {v.to}
                    </p>
                  ))}
                  {row.dimensions &&
                    objectives.map((k) => (
                      <p key={k}>
                        {k} · {Number(row.dimensions![k].toFixed(3))} ·{" "}
                        {row.gains.find((g) => g.objective === k)?.points.toFixed(2)} points
                      </p>
                    ))}
                </>
              )}
              {a.stress.map((v, i) => (
                <p key={i}>
                  {v.name} · {v.status} · {v.metrics?.completion ?? "Unknown"} h
                </p>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
