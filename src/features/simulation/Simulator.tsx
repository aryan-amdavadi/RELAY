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
              const entry = {
                name: f.get("name"),
                weight: n("weight"),
                changes: [change],
                added: [n("amount"), f.get("open") ? null : n("amount")],
                reject: n("loss"),
              };
              void request("run", { stamp: report.stamp, cases: [entry], probe: task });
            }}
          >
            <h3>Hypothetical disruption</h3>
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
        </>
      )}
    </div>
  );
}
