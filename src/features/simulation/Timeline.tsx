import { display } from "../../domain/pricing/money";
import type { execute } from "../../domain/simulation/run";
import type { Model } from "../../domain/simulation/model";
export function Timeline({
  result: r,
  title,
  m,
}: {
  result: ReturnType<typeof execute>;
  title: string;
  m: Model;
}) {
  if (!("trace" in r))
    return (
      <section className="issue">
        <h3>
          {title} · {r.status}
        </h3>
        <p>{"reason" in r ? r.reason : "Check the change or retry."} No commercial conclusion.</p>
      </section>
    );
  const money = (v: number | null) =>
    v === null ? "Open" : (v < 0 ? "−" : "") + display(Math.abs(v), m.currency);
  const hour = (v: number | null) => (v === null ? "Unknown" : v + " h");
  const max = Math.max(...r.trace.map((t) => t.end ?? 0), m.deadlineH ?? 0, 1);
  return (
    <section className="panel block-pad">
      <h3>
        {title} · {r.status}
      </h3>
      <p className="metric">
        {r.usable} / {m.demand} usable · {hour(r.arrivalH)}
      </p>
      <p>
        Last shipment {r.arrivalRange.map(hour).join(" – ")} · Complete order {hour(r.completionH)} ·
        Short {r.short}
      </p>
      <p>
        Time {r.time} · Slack {hour(r.slackH)} · Quantity {r.quantity}
      </p>
      <p className="metric">{r.costBoundsPaise.map(money).join(" – ")}</p>
      <p>
        Budget {r.budget} · Headroom {money(r.headroom)} · Additional{" "}
        {r.assumptions.added.map(money).join(" – ")}
      </p>
      <p>
        Evidence {r.evidenceComplete ? "complete" : "incomplete"} · {r.events} events{" "}
        {r.truncated ? "· shortened trace" : ""}
      </p>
      {r.failures.length > 0 && <p className="issue">{r.failures.join(" · ")}</p>}
      {r.trace
        .filter((t) => t.reason === "Missed pickup")
        .map((t) => (
          <p key={t.id} className="issue">
            Missed pickup · {t.id} ready at {hour(t.ready)}, departs at {hour(t.start)}, arrives at{" "}
            {hour(t.end)}.
          </p>
        ))}
      <p>Binding path · {r.critical.join(" → ") || "Unconfirmed"}</p>
      {r.trace.map((t) => (
        <div key={t.id}>
          <small>
            {t.stage} · {t.id} · {hour(t.start)} → {hour(t.end)} · {t.reason}
          </small>
          <div className="track" aria-hidden="true">
            <span
              style={{
                marginLeft: ((t.start ?? 0) / max) * 100 + "%",
                width: (((t.end ?? 0) - (t.start ?? 0)) / max) * 100 + "%",
              }}
            />
          </div>
        </div>
      ))}
      <details>
        <summary>Event table and quantity flow</summary>
        <div className="scroll" tabIndex={0} role="region" aria-label={title + " event table"}>
          <table>
            <caption>Elapsed hours from {m.start}</caption>
            <thead>
              <tr>
                {[
                  "Event",
                  "Needs",
                  "Blocked by",
                  "Resource",
                  "Ready",
                  "Setup",
                  "Wait",
                  "Work",
                  "Start",
                  "End",
                  "Consumed",
                  "Output",
                  "Scrap",
                  "Recovered",
                  "Evidence",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.trace.map((t) => {
                const f = r.flow.find((x) => x.id === t.id)!;
                return (
                  <tr key={t.id}>
                    <th>{t.id}</th>
                    {[
                      t.after.join(", "),
                      t.causes.join(", "),
                      t.resource,
                      t.ready,
                      t.setup,
                      t.wait,
                      t.work,
                      t.start,
                      t.end,
                      f.consumed,
                      f.output,
                      f.scrap,
                      f.recovered,
                      t.source,
                    ].map((x, i) => (
                      <td key={i}>{x ?? "?"}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
      <div className="paper-only">
        <p>
          Source scope {m.sourceSearch} · {m.zone} · {m.start}
        </p>
        {r.issues.map((i, k) => (
          <p key={k}>
            {i.reason} · {i.check}
          </p>
        ))}
        {m.charges.map((c) => (
          <p key={c.id}>
            {c.source} · {c.bounds.map(money).join(" – ")} · Advance {money(c.advance)} · Refundable{" "}
            {money(c.refundable)}
          </p>
        ))}
      </div>
      <details>
        <summary>Charges and unresolved facts</summary>
        {m.charges.map((c) => (
          <p key={c.id}>
            {c.source} · {c.bounds.map(money).join(" – ")} · Advance {money(c.advance)} · Refundable{" "}
            {money(c.refundable)}
          </p>
        ))}
        {r.issues.map((i, k) => (
          <p key={k}>
            {i.reason} · {i.check}
          </p>
        ))}
      </details>
    </section>
  );
}
