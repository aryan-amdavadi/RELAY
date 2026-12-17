import type { Plan } from "../../domain/coalition/search";
import { display } from "../../domain/pricing/money";
export function Inspector({ plan: p, currency }: { plan: Plan; currency: string }) {
  const money = (n: number | null) => display(n, currency);
  return (
    <section className="panel block-pad">
      <h3>Plan evidence · {p.status}</h3>
      <h4>Allocations</h4>
      {p.assignments.map((a) => (
        <div key={a.id} className="entry">
          <b>
            {a.task} · {a.name} × {a.count}
          </b>
          <p>
            {a.participation} · {a.facility ?? "Facility unconfirmed"} ·{" "}
            {a.resource ?? "Resource missing"}
          </p>
          <small>
            Publication {a.publication} · {a.source ?? "No task response"} · Expires{" "}
            {a.expires ?? "unknown"}
          </small>
        </div>
      ))}
      {p.pools.map((r) => (
        <p key={r.resource}>
          {r.resource} · {r.used} of {r.capacity} declared units · unreserved
        </p>
      ))}
      <details open>
        <summary>Cost breakdown</summary>
        {p.cost.trace.map((row, i) => (
          <div key={i} className="entry">
            <b>
              {row.label} · {money(row.low)}
              {row.low !== row.high ? " to " + money(row.high) : ""}
            </b>
            {row.detail?.trace.map((t, j) => (
              <p key={j}>
                {t.key} · {t.effect} · {money(t.low)} · {t.source}
              </p>
            ))}
            {row.detail && (
              <p>
                Advance {money(row.detail.cash.advance)} · Refundable {money(row.detail.cash.refundable)}{" "}
                · Balance {money(row.detail.cash.balance)}
              </p>
            )}
            <small>{row.source ?? "Missing evidence"}</small>
          </div>
        ))}
        <p>
          Order bounds · {money(p.cost.low)} / {money(p.cost.high)}
        </p>
      </details>
      <details open>
        <summary>Schedule and critical path</summary>
        {[p.schedule.earliest, p.schedule.latest].map((s, i) => (
          <div key={i}>
            <b>
              {i ? "Latest" : "Earliest"} arrival · {s.day === null ? "Unknown" : "day " + s.day}
            </b>
            <p>{s.path.join(" → ") || "Critical path incomplete"}</p>
            {s.rows.map((r) => (
              <p key={r.id}>
                {r.id} · days {r.start}–{r.end}
                {r.arrival !== null ? " · arrives day " + r.arrival : ""}
              </p>
            ))}
          </div>
        ))}
      </details>
      <h4>Handoffs</h4>
      {p.edges.length === 0 && <p>No task transfers.</p>}
      {p.edges.map((e) => (
        <p key={e.key}>
          {e.key} ·{" "}
          {e.remote
            ? e.details
              ? [e.details.owner, e.details.packaging, e.details.acceptance].join(" · ")
              : "Custody unresolved"
            : "Same facility"}{" "}
          · {e.days?.join("–") ?? "Unknown"} days · {money(e.amount)}
        </p>
      ))}
      <details>
        <summary>Evidence gaps · {p.issues.length}</summary>
        {p.issues.map((i, j) => (
          <p key={j}>
            {i.kind} · {i.at} · {i.reason}
          </p>
        ))}
      </details>
    </section>
  );
}
