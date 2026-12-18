"use client";
import { useRouter } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import type { Scope } from "../workspaces/client";
import type { View } from "../../server/alternatives/service";
import { categories, settings } from "../../domain/alternatives/contracts";
import { Compare } from "./Compare";
import { display } from "../../domain/pricing/money";
import "./finder.css";
export function Finder({ initial, scope }: { initial: View; scope: Scope }) {
  const router = useRouter();
  const [v, set] = useState(initial),
    [busy, wait] = useState(""),
    [notice, say] = useState("Ready for review"),
    [hidden, hide] = useState(false),
    [selected, pick] = useState<string[]>([]);
  const [changed, mark] = useState(false),
    [formKey, resetForm] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function request(operation: string, extra: object = {}) {
    active.current?.abort();
    const a = (active.current = new AbortController());
    wait(operation);
    say("Checking access and evaluating the selected scope…");
    try {
      const res = await fetch("/api/alternatives", {
        method: "POST",
        signal: a.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...scope,
          data: {
            operation,
            source: v.source,
            stamp: v.stamp,
            config: v.config,
            selected,
            revision: v.latest,
            request: crypto.randomUUID(),
            ...extra,
          },
        }),
      });
      if (!res.ok) {
        if (!a.signal.aborted) {
          hide(true);
          say(
            res.status === 409
              ? "Source or history changed. Reopen the current plan."
              : res.status === 422
                ? "Check the search or saved selection."
                : "Access or evidence unavailable.",
          );
        }
        return;
      }
      const next: View = await res.json();
      if (a.signal.aborted) return;
      set(next);
      mark(false);
      resetForm((k) => k + 1);
      hide(false);
      pick(
        operation === "run" && Reflect.has(extra, "config")
          ? selected.filter((k) => next.report?.rows.some((r) => r.key === k))
          : next.selected,
      );
      say(
        operation === "save"
          ? "Saved search " + next.latest
          : operation === "view"
            ? "Restored search " + Reflect.get(extra, "revision")
            : operation === "cancel"
              ? "Search cancelled"
              : operation === "approve"
                ? "Review approval recorded. Requirements unchanged."
                : "Search complete",
      );
      return next;
    } catch {
      if (!a.signal.aborted) {
        hide(true);
        say("Could not complete review. Refresh to check saved revisions.");
      }
    } finally {
      if (!a.signal.aborted) wait("");
    }
  }
  const { summary: m, report: r, config: s } = v;
  const href = "/alternatives?brief=" + v.source.id + "&plan=" + v.source.head;
  return (
    <div className="finder">
      <p role="status" aria-live="polite">
        {notice}
      </p>
      {hidden ? (
        <a href={href}>Reopen review</a>
      ) : (
        <>
          <section className="panel block-pad">
            <p className="eyebrow">Private review · No capacity reserved</p>
            <h2>
              Plan {v.source.head} · Brief {m.revision}
            </h2>
            <p>
              {m.quantity} {m.unit} ·{" "}
              {m.budget == null
                ? "Budget unknown"
                : (m.operator === "LT" ? "Under " : "Up to ") + display(m.budget, m.currency)}{" "}
              · {m.strict ? "Before" : "By"} day {m.deadline ?? "unknown"} from {m.day} · {m.zone}
            </p>
            <p>
              Planning scope · {m.search.termination} · {m.search.evaluated} evaluated
            </p>
            {m.participants.map((p, i) => (
              <p key={i}>
                {p.task} · {p.name} · {p.count}
              </p>
            ))}
            <details>
              <summary>Required specification and destination</summary>
              {m.tasks.map((t) => (
                <p key={t.id}>
                  {t.process} · {t.spec} · {t.location}
                </p>
              ))}
            </details>
            <label>
              Review source
              <select
                disabled={!!busy}
                value={v.source.simulation ?? ""}
                onChange={(e) =>
                  router.push(href + (e.target.value ? "&simulation=" + e.target.value : ""))
                }
              >
                <option value="">Reviewed plan only</option>
                {v.simulations.map((n) => (
                  <option value={n} key={n}>
                    Simulation revision {n}
                  </option>
                ))}
              </select>
            </label>
            {m.cases.map((c, i) => (
              <p key={i}>Required stress · {c.name}</p>
            ))}
          </section>
          <form
            className="panel block-pad"
            key={formKey}
            onChange={() => mark(true)}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const check = settings.safeParse({
                ...s,
                categories: f.getAll("category"),
                maxSuppliers: Number(f.get("maxSuppliers")),
                budget: Number(f.get("budget")),
                depth: Number(f.get("depth")),
                limit: Number(f.get("limit")),
                extension: Number(f.get("extension")),
                preferred: f.get("preferred") || undefined,
                exclude: f.getAll("exclude"),
                certifications: String(f.get("certs"))
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean),
              });
              if (!check.success) {
                say("Check permitted categories, supplier filters and limits.");
                return;
              }
              void request("run", { config: check.data, selected: [] });
            }}
          >
            <fieldset disabled={!!busy}>
              <legend>Permitted changes</legend>
              <div className="grid">
                {categories.map((k) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      defaultChecked={s.categories.includes(k)}
                      name="category"
                      value={k}
                    />
                    {k}
                  </label>
                ))}
              </div>
              <p>
                Explore a hypothetical deadline extension only with specification changes enabled. Your
                confirmed deadline stays binding.
              </p>
              <div className="grid">
                {(["extension", "maxSuppliers", "depth", "budget", "limit"] as const).map((k, i) => (
                  <label key={k}>
                    {
                      [
                        "Extra days for review",
                        "Maximum suppliers",
                        "Change depth",
                        "Candidate budget",
                        "Results to keep",
                      ][i]
                    }
                    <input
                      name={k}
                      required
                      type="number"
                      min={i ? 1 : 0}
                      max={[30, 20, 12, 256, 32][i]}
                      defaultValue={s[k]}
                    />
                  </label>
                ))}
                <label>
                  Preferred supplier
                  <select name="preferred" defaultValue={s.preferred ?? ""}>
                    <option value="">No preference</option>
                    {v.suppliers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Required certificates, comma separated
                  <input name="certs" defaultValue={s.certifications.join(", ")} />
                </label>
              </div>
              <details>
                <summary>Exclude suppliers</summary>
                {v.suppliers.map((p) => (
                  <label key={p.id}>
                    <input
                      name="exclude"
                      value={p.id}
                      type="checkbox"
                      defaultChecked={s.exclude.includes(p.id)}
                    />
                    {p.name}
                  </label>
                ))}
              </details>
              <button className="solid">Find alternatives</button>
            </fieldset>
          </form>
          {changed && (
            <p role="note">Run the search to apply edited settings. Previous results are hidden.</p>
          )}
          {busy === "run" && (
            <button onClick={() => request("cancel", { selected: [] })}>Cancel search</button>
          )}
          <div className="tools">
            {v.versions.map((z) => (
              <button
                key={z.revision}
                disabled={!!busy}
                onClick={() => request("view", { revision: z.revision, selected: [] })}
              >
                Restore {z.action} {z.revision}
              </button>
            ))}
          </div>
          {r && !changed && (
            <>
              <section className="facts">
                <h2>Review outcomes</h2>
                {v.threads.map((id, i) => (
                  <p key={id}>
                    <a href={"/inquiries?side=buyer&id=" + id}>Review unsent clarification {i + 1}</a> ·
                    Separate disclosure approval required
                  </p>
                ))}
                <p>Source · {r.baseline.status}</p>
                <p>{[...new Set(r.gaps.map((g) => g.cause))].join(" · ") || "No modeled blocker"}</p>
                <p className={r.scope.termination === "EXHAUSTIVE" ? "" : "warn"}>
                  {r.scope.termination} · {r.scope.considered} considered · {r.scope.evaluated} evaluated
                  · {r.feasible} feasible · {r.scope.retained} retained · {r.scope.simulations} replays.
                  Only within this scope.
                </p>
                <p>{r.explanation}</p>
              </section>
              <div className="grid">
                {r.rows.map((a, i) => (
                  <article className="panel block-pad" key={a.key}>
                    <p className="tag">
                      Option {i + 1} · {a.status}
                    </p>
                    <p>
                      {a.frontier
                        ? "Pareto frontier"
                        : a.dominatedBy
                          ? r.rows.some((y) => y.key === a.dominatedBy)
                            ? "Dominated by option " +
                              (r.rows.findIndex((y) => y.key === a.dominatedBy) + 1)
                            : "Dominated by another evaluated option"
                          : "Unranked"}
                      {a.score !== null ? " · " + a.score.toFixed(2) + " heuristic points" : ""}
                    </p>
                    <h3>{a.sources.map((p) => p.name).join(" + ")}</h3>
                    <p>Targets · {a.target.join(", ")}</p>
                    {a.change.delta.map((d) => (
                      <p key={d.task}>
                        {d.task} · {d.moved} units moved
                      </p>
                    ))}
                    {a.change.proposals.map((p, j) => (
                      <p key={j}>
                        {p.kind} · {p.from} → {p.to} · {p.restriction}
                      </p>
                    ))}
                    {a.window && (
                      <p>
                        Day {a.window.original} → {a.window.proposed} · {a.window.reason} ·{" "}
                        {a.window.benefit} · {a.window.downside} · {a.window.evidence} ·{" "}
                        {a.window.approval} Hypothetical timing · {a.proposedTiming}
                      </p>
                    )}
                    <p>
                      {a.after?.cost
                        .map((n) => (n == null ? "Open" : display(n, m.currency)))
                        .join(" – ") ?? "Unconfirmed"}{" "}
                      · {a.after?.completion ?? "Unknown"} h to complete
                    </p>
                    <details>
                      <summary>Checks and evidence</summary>
                      {a.sources.map((p, j) => (
                        <p key={j}>
                          {p.task} · {p.count} · {p.kind} · {p.state} · {p.ref.slice(0, 10)}
                        </p>
                      ))}
                      {a.checks.map((c, j) => (
                        <p key={j}>
                          {c.kind} · {c.outcome} · {c.reason}
                        </p>
                      ))}
                    </details>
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
                      Shortlist option {i + 1}
                    </label>
                    {a.status !== "FEASIBLE" && a.sources.length <= 5 && (
                      <button
                        disabled={!!busy}
                        onClick={() => request("draft", { choice: a.key, explicit: true })}
                      >
                        Prepare unsent questions for option {i + 1}
                      </button>
                    )}
                    {a.status === "FEASIBLE" && (
                      <button
                        disabled={!!busy}
                        onClick={() => request("handoff", { explicit: true, choice: a.key })}
                      >
                        Create advisory draft for option {i + 1}
                      </button>
                    )}
                    {v.approved === a.key && <p>Exploration approved only</p>}
                    {a.status === "APPROVAL" &&
                      v.versions[0]?.action === "save" &&
                      v.selected.includes(a.key) && (
                        <button
                          disabled={!!busy}
                          onClick={() => request("approve", { choice: a.key, explicit: true })}
                        >
                          Approve exploration of option {i + 1} only
                        </button>
                      )}
                  </article>
                ))}
              </div>
              <button disabled={!!busy} onClick={() => request("save")}>
                Save private search
              </button>
              {v.handoff && (
                <section className="facts">
                  <h3>Advisory draft only</h3>
                  <p>{v.handoff.notice}</p>
                  <pre>{JSON.stringify(v.handoff, null, 2)}</pre>
                  <a href={"/coalitions?brief=" + v.source.id}>Return to draft planning</a>
                </section>
              )}
              <div className="tools">
                <button
                  disabled={!!busy}
                  onClick={async () => {
                    const x = await request("export");
                    if (!x?.record) return;
                    const a = document.createElement("a");
                    a.download = "alternative-review.json";
                    a.href = URL.createObjectURL(
                      new Blob([JSON.stringify(x.record, null, 2)], { type: "application/json" }),
                    );
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                  }}
                >
                  Download alternative JSON
                </button>
                <button
                  disabled={!!busy}
                  onClick={async () => {
                    if ((await request("export"))?.record)
                      requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
                  }}
                >
                  Print comparison
                </button>
              </div>
              <Compare
                v={v}
                selected={selected}
                busy={!!busy}
                apply={(weights) => request("run", { config: { ...s, weights }, selected: [] })}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
