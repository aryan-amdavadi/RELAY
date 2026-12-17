"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import type { Scope } from "../workspaces/client";
import { call, url } from "../scout/client";
import type { Report } from "../../server/pricing/report";
import type { reevaluate } from "../../server/pricing/reevaluate";
import { display } from "../../domain/pricing/money";
import "./pricing.css";
type Row = Report["rows"][number];
function Card({ row: r, scope, refresh }: { row: Row; scope: Scope; refresh: () => void }) {
  const { quote: q, d, source: s } = r;
  const money = (n: number | null) => display(n, q.currency);
  const [pending, wait] = useState(false),
    [error, fail] = useState(""),
    [result, show] = useState<Awaited<ReturnType<typeof reevaluate>>>();
  async function act(action: string) {
    wait(true);
    fail("");
    try {
      const response = await call<Awaited<ReturnType<typeof reevaluate>>>(scope, action, {
        brief: s.brief,
        id: s.inquiry,
        version: r.lockVersion,
        digest: s.digest,
      });
      if (action === "commercial") location.assign(url(s.inquiry));
      else show(response);
    } catch (e) {
      fail((e as Error).message);
      show(undefined);
      refresh();
    } finally {
      wait(false);
    }
  }
  return (
    <article className="panel block-pad">
      <small>
        {q.quantity} {q.unit} · {q.line} · response {s.number}
      </small>
      <h3>{r.name}</h3>
      <h2>
        {d.state === "EXACT"
          ? money(d.lower!)
          : d.state === "RANGE"
            ? money(d.lower!) + " – " + money(d.upper!)
            : d.lower != null
              ? "At least " + money(d.lower)
              : d.upper != null
                ? "At most " + money(d.upper)
                : "Total unresolved"}
      </h2>
      <p>
        {d.state} · Budget {d.budget === "NONE" ? "No ceiling supplied" : d.budget} · Arrival{" "}
        {d.arrival ?? "Unconfirmed"}
      </p>
      <p>Expires {d.expiry ?? q.terms?.end ?? q.validUntil ?? "Unknown"}</p>
      <strong>
        {d.eligible
          ? "Eligible for price comparison"
          : d.reasons
              .filter((x) => x !== "COMPLETE")
              .map((x) => x.replaceAll("_", " "))
              .join(" · ")}
      </strong>
      {d.issues.map((i, n) => (
        <p key={n}>
          {i.term} · {i.question} <small>{i.source}</small>
        </p>
      ))}
      {r.conditions.map((t, i) => (
        <p key={i}>Condition · {t}</p>
      ))}
      <details>
        <summary>Calculation trace</summary>
        <p>Supplier total · {money(q.total)}</p>
        {d.cost && (
          <>
            <p>
              Calculated bounds · {money(d.cost.lower)} / {money(d.cost.upper)}
            </p>
            {d.cost.trace.map((t, i) => (
              <section key={i}>
                <b>
                  {t.key} · {t.effect}
                </b>
                <p>
                  {t.units} × {t.basis} · {t.low === null ? "Unknown" : money(t.low)}
                  {t.high !== t.low ? " to " + money(t.high) : ""}
                </p>
                <small>
                  {t.detail} · {t.source}
                </small>
              </section>
            ))}
            {d.cost.effective && (
              <p>
                Per {q.unit} · {money(d.cost.effective.roundedMinor)} rounded for display
              </p>
            )}
            <p>
              Advance · {money(d.cost.cash.advance)}
              <br />
              Balance · {money(d.cost.cash.balance)}
              <br />
              Refundable exposure · {money(d.cost.cash.refundable)}
            </p>
          </>
        )}
        <h4>Original quotation</h4>
        <pre>{JSON.stringify(q, null, 2)}</pre>
        <small>
          Submitted {s.quoted} · inquiry revision {s.revision} · publication {s.publication}
        </small>
        {r.checks.map((k) => (
          <p key={k.id}>
            {k.id} · {k.verdict} · {k.reason}
          </p>
        ))}
      </details>
      <div className="tools">
        {r.canDraft && (
          <button disabled={pending} className="outline" onClick={() => act("commercial")}>
            Draft clarification
          </button>
        )}
        {d.expiry && d.cost && d.state !== "REVIEW" && (
          <button disabled={pending} className="outline" onClick={() => act("reevaluate")}>
            Recheck matching
          </button>
        )}
        <a href={url(s.inquiry)}>Open Scout</a>
      </div>
      {result && (
        <p role="status">
          {result.before} → {result.after} · Changed{" "}
          {result.changed.map((k) => k.id + " " + k.verdict).join(", ") || "none"} · Open{" "}
          {result.open.join(", ") || "none"}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
export function OfferReview({ scope, brief, only }: { scope: Scope; brief: string; only?: string }) {
  const [data, set] = useState<Report>(),
    [error, fail] = useState("");
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const n = ++generation.current;
    fail("");
    try {
      const value = await call<Report>(scope, "report", { brief, ids: only ? [only] : undefined });
      if (n === generation.current) set(value);
    } catch (e) {
      if (n === generation.current) {
        set(undefined);
        fail((e as Error).message);
      }
    }
  }, [brief, only, scope]);
  useEffect(() => {
    const invalidate = () => {
      generation.current += 1;
    };
    const run = () => void refresh();
    const initial = setTimeout(run, 0);
    window.addEventListener("focus", run);
    return () => {
      clearTimeout(initial);
      window.removeEventListener("focus", run);
      invalidate();
    };
  }, [refresh]);
  useEffect(() => {
    if (!data) return;
    const next = Math.min(
      60000,
      ...data.rows.map((r) => (r.d.expiry ? Date.parse(r.d.expiry) - Date.parse(data.now) : 60000)),
    );
    const timer = setTimeout(refresh, Math.max(50, next));
    return () => clearTimeout(timer);
  }, [data, refresh]);
  return (
    <div className="pricing">
      <div className="tools">
        <a href="/inquiries">← Inquiries</a>
        <button className="outline" onClick={refresh}>
          Refresh prices
        </button>
      </div>
      <h2>Delivered order costs</h2>
      <p>Private buyer review · nonbinding</p>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Checking current terms…</p>
      ) : (
        <>
          <p>As of {data.now}</p>
          {!data.rows.length && <p>No current quotations. Review the submitted responses in Scout.</p>}
          <div className="priceGrid">
            {data.rows.map((r) => (
              <Card key={r.source.response} row={r} scope={scope} refresh={refresh} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
