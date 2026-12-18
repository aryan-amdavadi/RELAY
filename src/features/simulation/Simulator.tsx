"use client";
import { useCallback, useState, useEffect, useRef } from "react";
import type { Scope } from "../workspaces/client";
import type { Reference } from "../../server/simulation/source";
import type { Report } from "../../server/simulation/service";
import { Timeline } from "./Timeline";
import "./simulation.css";
export function Simulator({ scope, source }: { scope: Scope; source: Reference }) {
  const [report, set] = useState<Report>(),
    [notice, say] = useState("Loading current plan…"),
    [busy, wait] = useState(false);
  const active = useRef<AbortController | null>(null);
  const request = useCallback(
    async (operation: string, values: object = {}) => {
      active.current?.abort();
      const a = (active.current = new AbortController());
      wait(true);
      say("Checking plan and evidence…");
      try {
        const res = await fetch("/api/simulation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...scope, data: { operation, ...source, ...values } }),
          signal: a.signal,
        });
        if (!res.ok)
          throw Error(
            res.status === 422
              ? "Check quantities, hours and bounds."
              : res.status === 409
                ? "Plan or evidence changed. Reopen the reviewed plan."
                : "Current results unavailable. Check workspace access.",
          );
        const r: Report = await res.json();
        if (a.signal.aborted) return;
        set(r);
        say(
          operation === "save"
            ? "Saved simulation " + r.current
            : operation === "view"
              ? "Replayed revision " + r.current
              : "Evaluation complete",
        );
        return r;
      } catch (e) {
        if (!a.signal.aborted) {
          set(undefined);
          say((e as Error).message);
        }
      } finally {
        if (!a.signal.aborted) wait(false);
      }
    },
    [scope, source],
  );
  useEffect(() => {
    const token = setTimeout(() => void request("open"), 0);
    return () => {
      clearTimeout(token);
      active.current?.abort();
    };
  }, [request]);
  const m = report?.source;
  return (
    <div className="simulation">
      <header>
        <p className="eyebrow">Private analysis · No capacity reserved</p>
        <h2>What changes fulfillment?</h2>
        <p>
          Compare the reviewed plan with a hypothetical change. Supplier evidence and buyer requirements
          stay unchanged.
        </p>
        <a href={"/coalitions?brief=" + source.id}>Back to planning</a>{" "}
        {report && (
          <a
            href={
              "/alternatives?brief=" +
              source.id +
              "&plan=" +
              source.head +
              (report.current ? "&simulation=" + report.current : "")
            }
          >
            Find alternatives
          </a>
        )}{" "}
        <a href="/simulation-lab">Explore the synthetic lab</a>
        <div className="tools">
          <button disabled={busy} onClick={() => request("refresh")}>
            Refresh source
          </button>
          {busy && (
            <button
              onClick={() => {
                active.current?.abort();
                wait(false);
                set(undefined);
                say("Cancelled. Refresh to check current revisions.");
              }}
            >
              Cancel run
            </button>
          )}
        </div>
      </header>
      <p role="status" aria-live="polite">
        {notice}
      </p>
      {m && report && (
        <>
          <section className="panel block-pad">
            <h3>
              Plan {report.head} · brief revision {report.revision}
            </h3>
            <p>
              {m.demand} {m.unit} · {m.zone} · Day zero {m.start} · Checked {report.asOf}
            </p>
            <p>
              Search {m.sourceSearch} · {report.search.evaluated} of {report.search.limits.plans} plan
              limit. Working-day precision. Sub-day changes may shift work to the next declared day.
            </p>
            <p>
              Deadline {m.deadlineOp === "LT" ? "before" : "by"} {m.deadlineH ?? "unknown"} h · budget{" "}
              {m.budgetOp === "LT" ? "under" : "up to"} {m.ceilingPaise ?? "unknown"} {m.currency} minor
              units. {report.version.engine} · {report.version.comparison} · {report.version.rounding}
            </p>
            {report.savedAt && <p>Saved at {report.savedAt}. Results recomputed with current access.</p>}
            <details>
              <summary>Source facts and working hours</summary>
              {m.tasks.map((t) => (
                <p key={t.id}>
                  {t.id} · {t.stage} · {t.duration ?? "Unknown"} h ·{" "}
                  {t.resource ?? "No resource evidence"} ·{" "}
                  {t.windows.map((w) => w.join("–")).join(", ") || "Calendar missing"}
                </p>
              ))}
            </details>
          </section>
          <form
            className="panel block-pad"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const n = (k: string) => Number(f.get(k));
              const task = String(f.get("task"));
              const change = {
                task,
                delay: n("delay"),
                extra: n("extra"),
                pickup: n("pickup") || undefined,
                assume: f.get("assume") ? n("assume") : undefined,
                outage: f.get("end") ? [n("begin"), n("end")] : undefined,
                target: f.get("target"),
              };
              const previous = report.cases.at(-1)!;
              const join = f.has("join");
              const others = join ? previous.changes.filter((x) => x.task !== task) : [];
              const entry = {
                name: f.get("name"),
                weight: n("weight"),
                changes: [...others, change],
                added: [n("amount"), f.get("open") ? null : n("amount")],
                reject: n("loss"),
              };
              void request("run", {
                stamp: report.stamp,
                cases: f.has("append")
                  ? [...report.cases, entry]
                  : join
                    ? [...report.cases.slice(0, -1), entry]
                    : [entry],
                probe: task,
              });
            }}
          >
            <h3>Hypothetical disruption</h3>
            <label>
              <input type="checkbox" name="append" disabled={report.cases.length >= 8} />
              Add to evaluated set · up to eight
            </label>
            <label>
              <input name="join" type="checkbox" />
              Keep other task changes from the last scenario. This form sets the new case totals for cost
              and rejects. Add to set to keep the prior case too.
            </label>
            <fieldset disabled={busy} className="grid10">
              <label>
                Scenario name
                <input required name="name" maxLength={60} defaultValue="Delay review" />
              </label>
              <label>
                Task to change
                <select name="task">
                  {m.tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.stage} · {t.id}
                    </option>
                  ))}
                </select>
              </label>
              {[
                ["delay", "Release delay · hours"],
                ["extra", "Extra work · hours"],
                ["amount", "Added cost · " + m.currency + " minor units"],
                ["loss", "Rejected units"],
                ["weight", "Scenario weight"],
              ].map(([k, title]) => (
                <label key={k}>
                  {title}
                  <input
                    type="number"
                    name={k}
                    min={k === "weight" ? 1 : 0}
                    defaultValue={k === "weight" ? 1 : 0}
                  />
                </label>
              ))}
              <label>
                <input name="open" type="checkbox" />
                Upper cost unknown
              </label>
            </fieldset>
            <details>
              <summary>Outage, transport or pickup</summary>
              <div className="grid10">
                <label>
                  Closure applies to
                  <select name="target">
                    <option value="task">Task</option>
                    <option value="facility">Facility</option>
                    <option value="resource">Shared resource</option>
                  </select>
                </label>
                {[
                  ["begin", "Closure from hour"],
                  ["end", "Reopen at hour"],
                  ["pickup", "Transport departures every N hours"],
                  ["assume", "Assume missing transit hours"],
                ].map(([k, title]) => (
                  <label key={k}>
                    {title}
                    <input name={k} type="number" min="0" />
                  </label>
                ))}
              </div>
            </details>
            <button disabled={busy} className="solid">
              Run simulation
            </button>
          </form>
          <div className="grid10">
            <Timeline title="Unchanged baseline" m={m} result={report.baseline} />
            {report.runs.map((r, i) => (
              <div key={i}>
                <Timeline title={report.cases[i].name} m={m} result={r} />
                {report.changes[i] && (
                  <p>
                    First binding change {report.changes[i]?.first ?? "none"} · arrival change{" "}
                    {report.changes[i]?.arrivalDelta ?? "unknown"} h · path{" "}
                    {report.changes[i]?.switched ? "changed" : "unchanged"} · affected tasks{" "}
                    {report.changes[i]?.changed.map((t) => t.id).join(", ") || "none"}
                  </p>
                )}
              </div>
            ))}
          </div>
          {report.probe && (
            <section>
              <h3>Single change sensitivity</h3>
              <p>
                Release range 0–{report.probe.cap} h in {report.probe.step} h steps. Latest passing
                sample {report.probe.lastPassing ?? "none"} h. Immediate precedence float{" "}
                {report.probe.float ?? "unknown"} h. First observed impact{" "}
                {report.probe.firstImpact ?? "unknown"} h. Budget tolerance{" "}
                {report.probe.freight ?? "unknown"} minor units.
              </p>
            </section>
          )}
          <button
            disabled={busy || !report.summary.complete}
            onClick={() =>
              request("save", {
                stamp: report.stamp,
                cases: report.cases,
                revision: report.history[0] ?? 0,
                request: crypto.randomUUID(),
              })
            }
          >
            Save evaluated scenarios
          </button>
          <section className="panel block-pad">
            <h3>Evaluated set</h3>
            <div className="tools">
              {["Download JSON", "Print decision record"].map((label, i) => (
                <button
                  key={label}
                  disabled={busy}
                  onClick={async () => {
                    const r = await request("export", {
                      stamp: report.stamp,
                      cases: report.cases,
                      compare: report.comparison.columns.map((c) => c.key),
                    });
                    if (!r?.record) return;
                    if (i === 1) {
                      requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
                      return;
                    }
                    const a = document.createElement("a");
                    a.download = "fulfillment-review.json";
                    a.href = URL.createObjectURL(
                      new Blob([JSON.stringify(r.record, null, 2)], { type: "application/json" }),
                    );
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
                  }}
                >
                  {label}
                </button>
              ))}
              {m.issues.length > 0 && (
                <button
                  disabled={busy}
                  onClick={() => request("draft", { stamp: report.stamp, cases: report.cases })}
                >
                  Prepare unsent Scout questions
                </button>
              )}
            </div>
            {report.threads.map((id, i) => (
              <p key={id}>
                <a href={"/inquiries?side=buyer&id=" + id}>Review unsent inquiry {i + 1}</a>
              </p>
            ))}
            <p>
              Each task inquiry requires its own disclosure review and approval. No automatic sending.
            </p>
            <p>
              {report.summary.evaluated} / {report.summary.total} evaluated ·{" "}
              {report.summary.coveredWeight} / {report.summary.totalWeight} weight. Selected scenarios
              only.
            </p>
            {Object.entries(report.summary.counts).map(([k, n]) => (
              <p key={k}>
                {k} · {n} cases ·{" "}
                {report.summary.weightByStatus[k as keyof typeof report.summary.counts]} /{" "}
                {report.summary.totalWeight} weight
              </p>
            ))}
            <p>
              Last shipment p50 {report.summary.p50H ?? "unknown"} h · p95{" "}
              {report.summary.p95H ?? "unknown"} h · full order p95{" "}
              {report.summary.fullP95H ?? "unknown"} h
            </p>
            <p>
              Overlapping weights ·{" "}
              {Object.entries(report.summary.failures)
                .map(([k, n]) => k + " " + n)
                .join(" · ")}
            </p>
            <div className="paper-only">
              <h4>Evaluated assumptions</h4>
              <pre>{JSON.stringify(report.cases, null, 2)}</pre>
            </div>
            <details>
              <summary>Evaluated assumptions</summary>
              <pre>{JSON.stringify(report.cases, null, 2)}</pre>
            </details>
            <div className="tools">
              {report.history.map((n) => (
                <button
                  key={n}
                  disabled={busy}
                  onClick={() => request("view", { revision: n, stamp: report.stamp })}
                >
                  Replay revision {n}
                </button>
              ))}
            </div>
          </section>
          <section className="panel block-pad">
            <h3>Compare existing plans</h3>
            {report.comparison.choices.length ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const compare = new FormData(e.currentTarget).getAll("plan");
                  void request("run", { compare, stamp: report.stamp, cases: report.cases });
                }}
              >
                <p>Select up to two alternatives for the same confirmed demand.</p>
                {report.comparison.choices.map((x) => (
                  <label key={x.key}>
                    <input name="plan" type="checkbox" value={x.key} />
                    {x.label}
                  </label>
                ))}
                <button disabled={busy}>Compare plans</button>
              </form>
            ) : (
              <p>No other current selection or scoped offer has enough comparable evidence.</p>
            )}
          </section>
          {report.comparison.columns.length > 0 && (
            <div className="grid10">
              <div>
                <h3>Reviewed selection</h3>
                {report.runs.map((r, i) => (
                  <Timeline key={i} title={report.cases[i].name} m={m} result={r} />
                ))}
              </div>
              {report.comparison.columns.map((c) => (
                <div key={c.key}>
                  <h3>{c.label}</h3>
                  <Timeline result={c.baseline} title="Baseline" m={c.source} />
                  {c.runs.map((r, i) =>
                    r ? (
                      <Timeline key={i} result={r} m={c.source} title={report.cases[i].name} />
                    ) : (
                      <p key={i}>
                        Cannot map this stress to a unique equivalent task or verified shared resource.
                      </p>
                    ),
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
