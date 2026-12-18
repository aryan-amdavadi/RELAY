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
      {r.rank >= 0 && (
        <strong className="priceRank">
          {r.rank === 0
            ? "Lowest complete eligible price among these offers"
            : "Price group " + (r.rank + 1)}
          {r.tied ? " · Tied" : ""}
        </strong>
      )}
      <small>
        {q.quantity} {q.unit} · {q.line} · response {s.number}
      </small>
      <h3>{r.name}</h3>
      <a
        href={
          "/negotiation?brief=" +
          s.brief +
          "&inquiry=" +
          s.inquiry +
          "&revision=" +
          s.revision +
          "&number=" +
          s.number
        }
      >
        Explore negotiation
      </a>
      {r.rank === 0 && (
        <p>
          All mandatory checks passed for this exact delivered price. An open quote could cost less once
          confirmed.
        </p>
      )}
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
      {r.headroom && (
        <section>
          <b>Private {r.headroom.combined ? "combined" : ""} headroom</b>
          {r.headroom.ceiling != null && (
            <p>
              {r.headroom.ceiling < 0
                ? "Already over the ceiling"
                : "Up to " + money(r.headroom.ceiling) + " more fits the ceiling."}
            </p>
          )}
          {r.headroom.tie != null && r.headroom.tie >= 0 && (
            <p>
              {money(r.headroom.tie)} more ties the lowest eligible price.{" "}
              {r.headroom.beat! >= 0 ? "At most " + money(r.headroom.beat!) + " more beats it." : ""}
            </p>
          )}
          <small>Arithmetic only. Other facts must stay equal.</small>
        </section>
      )}
      {r.change && (
        <details>
          <summary>What changed?</summary>
          <p>Prior submission on this inquiry revision · recalculated at review time</p>
          <p>{r.change.changed.join(", ") || "No price input changes"}</p>
          <p>
            {r.change.from.join(" · ")} → {r.change.to.join(" · ")}
          </p>
          <p>
            {r.change.difference === null
              ? "Price difference unavailable"
              : (r.change.difference < 0 ? "−" : "+") +
                money(Math.abs(r.change.difference)) +
                " · " +
                (r.change.percent ?? "Percentage unavailable")}
          </p>
          <pre>{JSON.stringify(r.change.prior, null, 2)}</pre>
        </details>
      )}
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
            {d.state === "EXACT" && d.cost.effective && (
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
        {r.selected.length > 0 && (
          <p>Clear the private scenario before drafting or rechecking the submitted price.</p>
        )}
        {!r.selected.length && r.canDraft && (
          <button disabled={pending} className="outline" onClick={() => act("commercial")}>
            Draft clarification
          </button>
        )}
        {!r.selected.length && d.expiry && d.cost && d.state !== "REVIEW" && (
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
  const [selected, choose] = useState<string[]>([]),
    [page, jump] = useState(0);
  const [printing, printAll] = useState(false);
  useEffect(() => {
    if (!printing) return;
    const finish = () => printAll(false);
    window.addEventListener("afterprint", finish);
    const frame = requestAnimationFrame(() => {
      document.querySelectorAll<HTMLDetailsElement>(".pricing details").forEach((e) => (e.open = true));
      window.print();
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", finish);
    };
  }, [printing]);
  const heading = useRef<HTMLHeadingElement>(null);
  function navigate(n: number) {
    jump(n);
    heading.current?.focus();
  }
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const n = ++generation.current;
    fail("");
    try {
      const value = await call<Report>(scope, "report", {
        brief,
        selected,
        ids: only ? [only] : undefined,
      });
      if (n === generation.current) {
        jump((p) => Math.max(0, Math.min(p, Math.ceil(value.rows.length / 3) - 1)));
        set(value);
      }
    } catch (e) {
      if (n === generation.current) {
        set(undefined);
        fail((e as Error).message);
      }
    }
  }, [brief, only, scope, selected]);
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
      <h2 tabIndex={-1} ref={heading}>
        Delivered order costs
      </h2>
      <p>Private buyer review · nonbinding</p>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Checking current terms…</p>
      ) : (
        <>
          <div className="tools">
            {["Export comparison JSON", "Print breakdown"].map((title, i) => (
              <button
                key={title}
                className="outline"
                onClick={async () => {
                  const request = ++generation.current;
                  try {
                    const current = await call<Report>(scope, "exportOffers", {
                      brief,
                      ids: only ? [only] : undefined,
                      selected,
                    });
                    if (request !== generation.current) return;
                    set(current);
                    if (i) {
                      printAll(true);
                      return;
                    }
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(
                      new Blob([JSON.stringify(current, null, 2)], { type: "application/json" }),
                    );
                    a.download = "nonbinding-offers.json";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                  } catch (e) {
                    if (request !== generation.current) return;
                    set(undefined);
                    fail((e as Error).message);
                  }
                }}
              >
                {title}
              </button>
            ))}
          </div>
          <p>
            Revision {data.order.revision} · {data.order.product} · {data.order.quantity}{" "}
            {data.order.unit} · {data.order.destinations.join(", ")}
            <br />
            Arrival {data.order.strict ? "before" : "by"} {data.order.deadline ?? "unconfirmed"} ·{" "}
            {data.order.zone} ·{" "}
            {data.order.ceiling == null
              ? "Ceiling unresolved"
              : (data.order.operator === "LT" ? "Under " : "Up to ") +
                display(data.order.ceiling, data.order.currency)}
            <br />
            As of {data.now} · {data.rows.length} offers evaluated{" "}
            {data.truncated
              ? "· First " + data.cap + " only. More offers exist."
              : "· Complete current selection"}
          </p>
          {only && <a href={"/inquiries?offers=" + brief}>Compare all submitted quotations</a>}
          {!!data.rows.length && !data.rows.some((r) => r.d.eligible) && (
            <strong>No complete eligible price. Review the open facts and conflicts below.</strong>
          )}
          {Array.from(new Set([...selected, ...data.rows.flatMap((r) => r.options)])).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={selected.includes(key)}
                onChange={(e) => {
                  jump(0);
                  set(undefined);
                  choose(e.target.checked ? [...selected, key] : selected.filter((k) => k !== key));
                }}
              />{" "}
              Include optional {key} · private scenario
            </label>
          ))}
          <div className="tools">
            {page > 0 && <button onClick={() => navigate(page - 1)}>Previous offers</button>}
            {(page + 1) * 3 < data.rows.length && (
              <button onClick={() => navigate(page + 1)}>More offers</button>
            )}
          </div>
          {!data.rows.length && <p>No current quotations. Review the submitted responses in Scout.</p>}
          <div className="priceGrid">
            {(printing ? data.rows : data.rows.slice(page * 3, page * 3 + 3)).map((r) => (
              <Card
                key={r.source.digest + r.d.state + r.d.eligible}
                row={r}
                scope={scope}
                refresh={refresh}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
