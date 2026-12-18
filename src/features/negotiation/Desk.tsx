"use client";
import { useState, useRef, useEffect } from "react";
import type { Scope } from "../workspaces/client";
import type { View } from "../../server/negotiation/service";
import { WarRoom } from "./WarRoom";
import { Controls } from "./Controls";
import { display } from "../../domain/pricing/money";
import "../alternatives/finder.css";
import "./desk.css";
export function Desk({ initial, scope }: { initial: View; scope: Scope }) {
  const [v, set] = useState(initial),
    [selected, pick] = useState<string[]>([]),
    [busy, wait] = useState(""),
    [dirty, mark] = useState(false),
    [failed, hide] = useState(false),
    [notice, say] = useState("Ready for review"),
    [form, reset] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const { report: r, ref, config: p } = v,
    t = r.baseline.terms,
    c = r.baseline.cost;
  const money = (n: number | null) => display(n, t.currency);
  async function call(operation: string, extra: object = {}) {
    active.current?.abort();
    const a = (active.current = new AbortController());
    wait(operation);
    say("Checking permissions and commercial evidence…");
    try {
      const res = await fetch("/api/negotiation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...scope,
          data: {
            operation,
            source: ref,
            session: v.session,
            stamp: v.stamp,
            config: p,
            revision: v.latest,
            request: crypto.randomUUID(),
            selected,
            ...extra,
          },
        }),
        signal: a.signal,
      });
      if (!res.ok) {
        if (!a.signal.aborted) {
          hide(res.status !== 422);
          say(
            res.status === 409
              ? "Source or revision changed. Reopen the quotation."
              : res.status === 422
                ? "Check proposal, permissions and saved selection."
                : "Review unavailable. Reopen the quotation.",
          );
        }
        return;
      }
      const next: View = await res.json();
      if (a.signal.aborted) return;
      set(next);
      pick(next.selected);
      reset((i) => i + 1);
      mark(false);
      say(
        operation === "cancel"
          ? "Review cancelled"
          : operation === "view"
            ? "Revision restored"
            : operation === "run"
              ? "Comparison ready"
              : operation === "open"
                ? "Ready for review"
                : "Recorded " + next.action + " · revision " + next.latest,
      );
      return next;
    } catch {
      if (!a.signal.aborted) {
        hide(true);
        say("Review interrupted. Reopen to check history.");
      }
    } finally {
      if (!a.signal.aborted) wait("");
    }
  }
  const open = (source: object, session?: string) =>
    call("open", { source, session, selected: [], config: {}, revision: 0 });
  const base = { ...ref, alternative: undefined, simulation: undefined };
  return (
    <div className="finder negotiation">
      <p role="status" aria-live="polite">
        {notice}
      </p>
      {failed ? (
        <a href={"/inquiries?offers=" + ref.brief}>Return to quotations</a>
      ) : (
        <>
          <section className="decision">
            <small>PRIVATE REVIEW · NO AGREEMENT</small>
            <h2>{v.name}</h2>
            <p>
              {t.quantity} {t.unit} · {t.product} · response {ref.number}
            </p>
            <p className="money">
              {money(c.low)} – {money(c.high)}
            </p>
            <p>
              {r.baseline.validity} · {t.window?.join(" to ") ?? "Delivery unconfirmed"}
            </p>
          </section>
          <fieldset disabled={!!busy} className="grid internal-only">
            <legend>Review scope</legend>
            <label>
              Quotation
              <select
                value={ref.inquiry}
                onChange={(e) => open(v.offers.find((o) => o.ref.inquiry === e.target.value)!.ref)}
              >
                {v.offers.map((o) => (
                  <option key={o.ref.inquiry} value={o.ref.inquiry}>
                    {o.name} · {o.ref.number}
                  </option>
                ))}
              </select>
            </label>
            {v.plan && (
              <label>
                Reviewed plan
                <select
                  value={ref.plan ?? ""}
                  onChange={(e) => open({ ...base, plan: Number(e.target.value) || undefined })}
                >
                  <option value="">Offer alone</option>
                  <option value={v.plan}>Plan {v.plan}</option>
                </select>
              </label>
            )}
            {ref.plan && (
              <>
                <label>
                  Stress revision
                  <select
                    value={ref.simulation ?? ""}
                    onChange={(e) => open({ ...base, simulation: Number(e.target.value) || undefined })}
                  >
                    <option value="">No saved stresses</option>
                    {v.simulations.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Saved alternative search
                  <select
                    value={ref.alternative ?? ""}
                    onChange={(e) => open({ ...ref, alternative: Number(e.target.value) || undefined })}
                  >
                    <option value="">None selected</option>
                    {v.alternatives.map((a) => (
                      <option key={a.revision}>{a.revision}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <label>
              Private session
              <select value={v.session} onChange={(e) => open(ref, e.target.value)}>
                {Array.from(new Set([v.session, ...v.sessions])).map((k, i) => (
                  <option key={k} value={k}>
                    Review {i + 1} · {k.slice(0, 6)}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={() => open(ref, crypto.randomUUID())}>Start new review</button>
          </fieldset>
          <section className="facts">
            <h2>Source evidence</h2>
            <p>
              {r.baseline.unknown.join(" · ") || "No listed price blockers"} · Advance {money(c.advance)}{" "}
              · Inspection, warranty and balance timing unconfirmed unless separately documented
            </p>
            <details>
              <summary>Delivered cost calculation</summary>
              {c.trace.map((f, i) => (
                <p key={i}>
                  {f.key} · {f.effect} · {money(f.low)} – {money(f.high)}
                </p>
              ))}
            </details>
            <p>
              Agreement zone · {r.zone.outcome} · {r.zone.reason}
            </p>
            <p>
              {r.prices.warning} · {r.prices.n} comparable · {r.prices.range?.map(money).join(" – ")}
            </p>
            <h3>Fallbacks · BATNA</h3>
            {r.batna.choices.map((a, i) => (
              <p key={i}>
                {a.kind} · {money(a.low)} – {money(a.high)} · {a.usable ? "Eligible" : "Unconfirmed"} ·{" "}
                {a.reason.join(" · ")}
              </p>
            ))}
            <p>
              {r.batna.note} · {r.batna.stop}
            </p>
            <h3>Leverage</h3>
            {r.leverage.length ? (
              r.leverage.map((a) => (
                <p key={a.subject}>
                  {a.subject} · {a.source} · {a.effect} · {a.limit}
                </p>
              ))
            ) : (
              <p>No supported leverage identified.</p>
            )}
          </section>
          <Controls
            key={form}
            p={p}
            dirty={() => mark(true)}
            disabled={!!busy}
            apply={(config) =>
              config
                ? call("run", { config, selected: [] })
                : say("Check permissions, values and boundaries.")
            }
          />
          {busy === "run" && (
            <button onClick={() => call("cancel", { config: {}, selected: [] })}>Cancel review</button>
          )}
          <div className="items">
            {v.versions.map((h) => (
              <button
                key={h.revision}
                disabled={!!busy}
                onClick={() => call("view", { revision: h.revision })}
              >
                Restore {h.action} {h.revision}
              </button>
            ))}
          </div>
          {dirty ? (
            <p>Compare again to apply changes to your private review.</p>
          ) : (
            <>
              <section className="facts">
                <h2>{r.advice}</h2>
                <p>
                  {r.scope.termination} · {r.scope.evaluated} evaluated · {r.scope.retained} retained ·{" "}
                  {r.scope.feasible} feasible · {r.scope.simulations} replays
                </p>
                {!r.scope.feasible && <p>No feasible proposal in this search.</p>}
                {v.sourceLimit && <p>Only part of the available offer pool was examined.</p>}
                <p>
                  {r.history.remaining} concessions left · {r.history.rounds} recorded responses
                </p>
              </section>
              <div className="grid">
                {r.rows.map((a, i) => (
                  <article className="panel block-pad" key={a.key}>
                    <small>
                      {a.status} ·{" "}
                      {a.frontier ? "Pareto frontier" : a.dominatedBy ? "Dominated" : "Unranked"}
                    </small>
                    <h3>
                      {i + 1} · {a.family}
                    </h3>
                    <p className="money">
                      {money(a.cost.low)} – {money(a.cost.high)}
                    </p>
                    {a.delta.map((d) => (
                      <p key={d.key}>
                        {d.objective} · {String(d.from ?? "Unknown")} → {String(d.to)}{" "}
                        {d.approval && "· Approval required"}
                      </p>
                    ))}
                    {a.plan.steps.map((d) => (
                      <p key={d.term}>
                        Concession {d.order} · {d.term} for {d.reciprocal.join(", ") || "missing return"}{" "}
                        · {d.condition}
                      </p>
                    ))}
                    <p>{a.reasons.join(" · ")}</p>
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.includes(a.key)}
                        disabled={!!busy || (selected.length >= 3 && !selected.includes(a.key))}
                        onChange={(e) =>
                          pick(
                            e.target.checked
                              ? [...selected, a.key]
                              : selected.filter((k) => k !== a.key),
                          )
                        }
                      />
                      Compare option {i + 1}
                    </label>
                  </article>
                ))}
              </div>
              <section>
                <h3>Internal negotiation record</h3>
                <p>
                  Private buyer strategy · never forward · {r.engine} · response {ref.number} · maximum{" "}
                  {money(r.limits.max)} · advance limit {money(p.maxDeposit ?? null)}
                </p>
                <button
                  disabled={!!busy}
                  onClick={async () => {
                    const next = await call("export");
                    if (!next?.internal) return;
                    const a = document.createElement("a");
                    a.download = "private-negotiation.json";
                    a.href = URL.createObjectURL(
                      new Blob([JSON.stringify(next.internal, null, 2)], { type: "application/json" }),
                    );
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                  }}
                >
                  Download private JSON
                </button>
                <button
                  disabled={!!busy}
                  onClick={async () => {
                    if ((await call("export"))?.internal)
                      requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
                  }}
                >
                  Print private summary
                </button>
              </section>
              <WarRoom
                v={v}
                selected={selected}
                busy={!!busy}
                apply={(weights) => call("run", { config: { ...p, weights }, selected: [] })}
              />
              <fieldset disabled={!!busy || r.history.closed}>
                <legend>Private record</legend>
                {selected.length === 1 &&
                  r.rows.some(
                    (a) =>
                      a.key === selected[0] &&
                      (a.status === "FEASIBLE" ||
                        (a.status === "APPROVAL" && v.action === "approval" && v.choice === a.key)),
                  ) && (
                    <button onClick={() => call("handoff", { choice: selected[0], explicit: true })}>
                      Create advisory handoff
                    </button>
                  )}
                {v.handoff && (
                  <section className="facts">
                    <h3>{v.handoff.label}</h3>
                    <p>{v.handoff.notice}</p>
                    <pre>{JSON.stringify(v.handoff.proposal, null, 2)}</pre>
                    <a href={"/inquiries?offers=" + ref.brief}>Return to offer review</a>
                  </section>
                )}
                <button
                  disabled={
                    !selected.length ||
                    (selected.length > 1 && !selected.every((k) => r.packages.set.includes(k)))
                  }
                  onClick={() => call("preview")}
                >
                  Preview unsent draft
                </button>
                {v.preview && selected.join() === v.selected.join() && (
                  <section className="facts">
                    <h3>Supplier-facing preview</h3>
                    <pre>{v.preview.text}</pre>
                    {v.action === "preview" && (
                      <button onClick={() => call("draft", { explicit: true, proof: v.preview?.proof })}>
                        Save unsent draft
                      </button>
                    )}
                  </section>
                )}
                <button className="solid" onClick={() => call("save")}>
                  Save private revision
                </button>
                {selected.length === 1 && v.selected.includes(selected[0]) && (
                  <>
                    {r.rows.find((a) => a.key === selected[0])?.status === "APPROVAL" && (
                      <button onClick={() => call("approval", { choice: selected[0], explicit: true })}>
                        Approve this exploration only
                      </button>
                    )}
                    <form
                      key={form}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        const terms = Object.fromEntries(
                          ["unit", "days", "deposit", "quantity", "shift"]
                            .filter((k) => f.get(k))
                            .map((k) => [k, Number(f.get(k))]),
                        );
                        void call("response", {
                          choice: selected[0],
                          explicit: true,
                          answer: {
                            state: f.get("state"),
                            terms,
                            accepted: f.getAll("accepted"),
                            rejected: f.getAll("rejected"),
                            requires: f.getAll("requires"),
                            until: f.get("until") || undefined,
                          },
                        });
                      }}
                    >
                      <h3>Manually recorded response · unverified</h3>
                      <label>
                        Reported position
                        <select name="state">
                          {[
                            "ambiguous",
                            "changed",
                            "conditional",
                            "clarification",
                            "rejected",
                            "withdrawn",
                            "expired",
                            "reported-assent",
                          ].map((k) => (
                            <option key={k}>{k}</option>
                          ))}
                        </select>
                      </label>
                      {r.rows
                        .find((a) => a.key === selected[0])
                        ?.delta.map((d) => (
                          <div key={d.key} className="items">
                            {["accepted", "rejected", "requires"].map((s) => (
                              <label key={s}>
                                <input type="checkbox" name={s} value={d.key} />
                                {s} · {d.key}
                              </label>
                            ))}
                          </div>
                        ))}
                      <div className="grid">
                        {["unit", "days", "deposit", "quantity", "shift"].map((k) => (
                          <label key={k}>
                            Reported {k}
                            <input type="number" name={k} min={k === "shift" ? -30 : 0} />
                          </label>
                        ))}
                        <label>
                          Reported valid through
                          <input type="date" name="until" />
                        </label>
                      </div>
                      <button>Record response privately</button>
                    </form>
                  </>
                )}
                <p>Save a single checked proposal before recording a response. No external delivery.</p>
                <button onClick={() => call("close", { explicit: true })}>
                  Close review without agreement
                </button>
              </fieldset>
            </>
          )}
        </>
      )}
    </div>
  );
}
