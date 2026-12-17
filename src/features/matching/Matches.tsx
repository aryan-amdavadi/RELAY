"use client";
import { useEffect, useRef, useState } from "react";
import { Start } from "../scout/Start";
import { Search, ChevronRight } from "lucide-react";
import type { Results } from "@/server/matching/service";
import { outcomes, type Request, type Filters } from "@/domain/matching/contracts";
import { explain } from "@/domain/matching/explain";
import type { Scope } from "../workspaces/client";
import { useReady } from "../suppliers/useReady";
import "./matches.css";
type Row = Results["rows"][number];
type Props = {
  scope: Scope;
  target: { id: string; revision: number; version: number };
  editable: boolean;
  terms: string[];
};
const titles = {
  COMPATIBLE: "Compatible on declared facts",
  NEEDS_CONFIRMATION: "Needs confirmation",
  CONFLICT: "Conflict",
};
function Details({ r }: { r: Row }) {
  return (
    <details>
      <summary>Why this result?</summary>
      <p>
        Passport v{r.publication} · option {r.key} · {r.process} · {r.fresh} · observed{" "}
        {r.observed.slice(0, 10)} {r.expiry && " · expires " + r.expiry.slice(0, 10)}
      </p>
      <p>
        Availability · {r.availability}. Evidence ·{" "}
        {r.evidence.map((e) => e.scope + " (" + e.state + " until " + e.until + ")").join(", ") ||
          "Undisclosed"}
      </p>
      {!!r.limits.length && <p>Limits · {r.limits.join(", ")}</p>}
      {r.conditions && <p>Conditions · {r.conditions}</p>}
      <table>
        <caption>Checks against this option</caption>
        <thead>
          <tr>
            <th>Constraint</th>
            <th>Requested</th>
            <th>Published</th>
            <th>Decision</th>
          </tr>
        </thead>
        <tbody>
          {r.checks.map((k) => (
            <tr key={k.id}>
              <th scope="row">
                {k.dimension}
                <small>{k.mandatory ? "Mandatory" : "Preference"}</small>
              </th>
              <td>
                {k.operator} {k.expected}
                <small>{k.basis}</small>
              </td>
              <td>
                {k.observed}
                <small>
                  {k.reference} {k.validUntil && " · " + k.validUntil}
                </small>
              </td>
              <td>
                <b data-verdict={k.verdict}>{k.verdict}</b> · {explain(k)} {k.condition}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!!r.questions.length && (
        <>
          <h4>Questions to resolve</h4>
          {r.questions.map((q) => (
            <p key={q.ids.join(",")}>
              <b>{q.recipient}</b> · {q.question}
              <small>
                {q.why} Requested · {q.answer}
              </small>
            </p>
          ))}
        </>
      )}
      {r.alternatives.map((a) => (
        <p key={a.key}>
          Option {a.key} · {a.label} · {titles[a.outcome]}
          <small>{a.reasons.join(", ")}</small>
        </p>
      ))}
    </details>
  );
}
export function Matches({ scope, target, terms, editable }: Props) {
  const ready = useReady(),
    lock = useRef(false),
    heading = useRef<HTMLHeadingElement>(null);
  const [selected, pick] = useState<string[]>([]);
  const [data, set] = useState<Results>(),
    [error, say] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (data) heading.current?.focus();
  }, [data]);
  async function load(action: Request["action"], change: Partial<Request> = {}) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    say("");
    try {
      const command = {
        ...target,
        action,
        ...(action === "start"
          ? {}
          : { run: data?.run, state: data?.state, limit: data?.limit, filters: data?.filters }),
        ...change,
      };
      const r = await fetch("/api/matching", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...scope, command }),
      });
      if (!r.ok) {
        set(undefined);
        say(
          r.status === 409
            ? "This revision or catalog changed. Reload the requirement and rerun."
            : r.status === 403 || r.status === 401 || r.status === 404
              ? "Access changed. Reload your workspace."
              : "Matching unavailable. Check your filters and retry.",
        );
        return;
      }
      const next: Results = await r.json();
      if (next.stale || action === "start") pick([]);
      set(next);
    } catch {
      set(undefined);
      say("Matching unavailable. Retry when connected.");
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  const filter = (f: Partial<Filters>) => load("read", { filters: { ...data!.filters, ...f } });
  return (
    <section className="matches panel block-pad" aria-label="Supplier matching" aria-busy={busy}>
      <a href={"/coalitions?brief=" + target.id}>Plan with multiple suppliers</a>
      <a href={"/inquiries?offers=" + target.id}>Compare delivered quotations</a>
      <p className="eyebrow">Confirmed · revision {target.revision}</p>
      <details>
        <summary>Review mandatory terms · {terms.length}</summary>
        <ul>
          {terms.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      </details>
      <div className="tools">
        {editable ? (
          <button
            className="solid"
            disabled={busy || !ready}
            onClick={() => load("start", { limit: data?.limit ?? 50 })}
          >
            <Search size={17} />
            {data ? "Rerun matching" : "Find suppliers"}
          </button>
        ) : (
          <p>Only a buyer with edit access can start a run.</p>
        )}
        {data && (
          <button className="outline" disabled={busy} onClick={() => load("read")}>
            Refresh results
          </button>
        )}
      </div>
      <p role="status">
        {busy
          ? "Checking published capabilities…"
          : data
            ? data.examined + " suppliers evaluated · " + data.shown + " after filters"
            : "Compare current declarations. No supplier will be contacted."}
      </p>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <h2 tabIndex={-1} ref={heading}>
            Supplier results
          </h2>
          {data.stale && (
            <p role="alert">
              Previous run is stale. Showing current public facts only. Rerun before comparing or saving.
            </p>
          )}
          <small>
            Revision {data.revision} ·{" "}
            {new Date(data.asOf).toLocaleString("en-IN", { timeZone: data.zone })} {data.zone} · limit{" "}
            {data.limit} · {data.complete ? "Complete scan" : "Partial coverage"}
          </small>
          <details>
            <summary>Matching history</summary>
            {data.history.map((h) => (
              <p key={h.id}>
                Revision {h.revision} · {h.created.slice(0, 10)} ·{" "}
                {h.revision !== target.revision
                  ? "Historical revision"
                  : h.id === data.run
                    ? "This run"
                    : "Earlier run"}{" "}
                · limit {h.limit}
              </p>
            ))}
            <small>
              History preserves revision references. Only current public declarations are displayed. Use
              the procurement copilot to preview a change before adopting it.
            </small>
          </details>
          <div className="match-counts">
            {outcomes.map((k) => (
              <div key={k}>
                <strong>{data.groups[k]}</strong>
                {titles[k]}
              </div>
            ))}
          </div>
          <p>
            {!data.examined
              ? "No published candidates. Check back after suppliers publish."
              : !data.groups.COMPATIBLE
                ? "No compatible suppliers in the " +
                  data.examined +
                  " evaluated. Review open questions before deciding."
                : "Check unresolved terms and evidence before deciding."}
          </p>
          {!data.groups.COMPATIBLE && !!data.gaps.length && (
            <small>
              Common gaps ·{" "}
              {data.gaps
                .slice(0, 4)
                .map((x) => x.dimension + " (" + x.count + ")")
                .join(", ")}
            </small>
          )}
          {data.truncated && editable && data.limit < 500 && (
            <button
              disabled={busy}
              className="outline"
              onClick={() => load("start", { limit: data.limit === 50 ? 150 : 500 })}
            >
              Evaluate more suppliers
            </button>
          )}
          <small>
            Default order · decision, fewer open mandatory checks, more preferences met, stable public
            reference. No price or delivery promise.
          </small>
          <fieldset disabled={busy} className="tools">
            <label>
              Outcome filter
              <select
                value={data.filters.group}
                onChange={(e) => filter({ group: e.target.value as Filters["group"] })}
              >
                <option value="ALL">All outcomes</option>
                {outcomes.map((k) => (
                  <option key={k} value={k}>
                    {titles[k]}
                  </option>
                ))}
              </select>
            </label>
            {(["dimension", "capability", "region", "evidence"] as const).map((k, n) => (
              <label key={k}>
                {["Open dimension", "Published capability", "Region", "Evidence status"][n]}
                <select
                  value={data.filters[k] ?? ""}
                  onChange={(e) => filter({ [k]: e.target.value || undefined })}
                >
                  <option value="">All</option>
                  {data.choices[k].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Order
              <select
                value={data.filters.sort}
                onChange={(e) => filter({ sort: e.target.value as Filters["sort"] })}
              >
                <option value="decision">Decision</option>
                <option value="name">Name</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={data.filters.saved}
                onChange={(e) => filter({ saved: e.target.checked })}
              />
              Shortlisted only
            </label>
          </fieldset>
          <div className="tools">
            <button
              className="outline"
              disabled={busy || data.stale || selected.length < 2}
              onClick={() => load("compare", { refs: selected })}
            >
              Compare selected ({selected.length})
            </button>
            {selected.length > 0 && (
              <button
                onClick={() => {
                  pick([]);
                  void load("read");
                }}
              >
                Clear selection
              </button>
            )}
            <small>
              Choose two or three options. Saving a reference changes no decision and starts no contact.
            </small>
          </div>
          {data.comparison.length >= 2 && (
            <section className="comparison">
              <h3>Side by side · revision {target.revision}</h3>
              {data.comparison[0].checks.map((c) => (
                <div key={c.id}>
                  <h4>
                    {c.dimension} · {c.operator} {c.expected}
                  </h4>
                  <div className="compare-grid">
                    {data.comparison.map((item) => {
                      const k = item.checks.find((x) => x.id === c.id);
                      return (
                        <div key={item.ref}>
                          <b>{item.name}</b>
                          <small>
                            Passport v{item.publication} · {item.label}
                          </small>
                          <p data-verdict={k?.verdict}>
                            {k?.verdict ?? "UNKNOWN"} · {k?.observed ?? "Unknown"}
                          </p>
                          {k && (
                            <small>
                              {explain(k)} · {k.basis}
                            </small>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          )}
          {!data.shown && <p>No results for these filters.</p>}
          {data.rows.map((r) => (
            <article key={r.ref}>
              <div className="tools">
                <h3>{r.name}</h3>
                <b className="match-state" data-verdict={r.outcome}>
                  {titles[r.outcome]}
                </b>
              </div>
              <p>
                {r.label} · {r.open} mandatory checks open
              </p>
              <small>
                Technical · {titles[r.technical]} / Commercial · {titles[r.commercial]}
              </small>
              <div className="tools">
                <label className="compare-check">
                  <input
                    type="checkbox"
                    checked={selected.includes(r.ref)}
                    disabled={busy || data.stale || (selected.length >= 3 && !selected.includes(r.ref))}
                    onChange={(e) =>
                      pick(e.target.checked ? [...selected, r.ref] : selected.filter((k) => k !== r.ref))
                    }
                  />
                  Compare {r.name}
                </label>
                {editable && (
                  <button
                    className="outline"
                    disabled={busy || data.stale}
                    onClick={() => load(r.saved ? "remove" : "save", { refs: [r.ref] })}
                  >
                    {r.saved ? "Remove from shortlist" : "Add to shortlist"}
                  </button>
                )}
              </div>
              {r.differences.length > 0 && (
                <details>
                  <summary>What changed?</summary>
                  <p>Compared with a previous run on revision {data.previousRevision}.</p>
                  {r.differences.map((line, n) => (
                    <p key={n}>{line}</p>
                  ))}
                </details>
              )}
              <Details r={r} />
              {editable &&
                !data.stale &&
                r.complete &&
                r.fresh === "CURRENT" &&
                (r.outcome !== "CONFLICT" || r.open > 0) && (
                  <Start
                    scope={scope}
                    target={{
                      ...target,
                      limit: data.limit as 50 | 150 | 500,
                      ref: r.ref,
                      run: data.run,
                      state: data.state,
                    }}
                    conflict={r.outcome === "CONFLICT"}
                  />
                )}
            </article>
          ))}
          <div className="tools">
            {data.next && (
              <button
                className="outline"
                disabled={busy || data.stale}
                onClick={() => load("read", { cursor: data.next! })}
              >
                Next results <ChevronRight size={16} />
              </button>
            )}
            {data.shown > 10 && (
              <button disabled={busy} onClick={() => load("read")}>
                First page
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
