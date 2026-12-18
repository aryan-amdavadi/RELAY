"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import type { Scope } from "../workspaces/client";
import type { Response } from "../../server/coalition/plans";
import type { Recipe } from "../../domain/coalition/decompose";
import { priorities, type Priority } from "../../domain/coalition/frontier";
import { Alternatives } from "./Alternatives";
import { display } from "../../domain/pricing/money";
import { Inspector } from "./Inspector";
import "./coalition.css";
export function Planner({ scope, id }: { scope: Scope; id: string }) {
  const [src, set] = useState<Response["source"]>(),
    [head, version] = useState(0),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [confirmed, confirm] = useState(false);
  const [result, show] = useState<Response["result"]>(),
    [priority, sort] = useState<Priority>("Cost"),
    [suppliers, choose] = useState<string[]>([]);
  const [saved, open] = useState<Response["current"]>(),
    [message, say] = useState(""),
    [dirty, mark] = useState(false),
    [epoch, advance] = useState(0);
  const [threads, link] = useState<string[]>([]);
  const active = useRef<AbortController | null>(null);
  const request = useCallback(
    async (operation: string, values: object = {}) => {
      active.current?.abort();
      const a = (active.current = new AbortController());
      wait(true);
      fail("");
      try {
        const res = await fetch("/api/coalition", {
          method: "POST",
          signal: a.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...scope, data: { operation, id, ...values } }),
        });
        if (!res.ok)
          throw Error(
            res.status === 422
              ? "Check the recipe, amounts and quantity limits."
              : res.status === 409
                ? "Plan or evidence changed. Refresh and review again."
                : "Access or service unavailable. Check workspace and retry.",
          );
        const r: Response = await res.json();
        if (a.signal.aborted) return;
        version(r.head);
        link(r.threads ?? []);
        open(r.current);
        say(
          operation === "save"
            ? "Saved revision " + r.head
            : operation === "archive"
              ? "Archived"
              : r.changed
                ? "Evidence changed. Prior results withheld. Review again."
                : operation === "refresh"
                  ? "Evidence unchanged."
                  : "",
        );
        if (r.source) {
          set(r.source);
          mark(false);
          advance((n) => n + 1);
          confirm(false);
          choose([]);
          show(undefined);
        }
        if (r.result) show(r.result);
        return r;
      } catch (e) {
        if (!a.signal.aborted) {
          fail((e as Error).message);
          show(undefined);
          set(undefined);
          link([]);
          open(undefined);
          say("");
        }
      } finally {
        if (!a.signal.aborted) wait(false);
      }
    },
    [scope, id],
  );
  useEffect(() => {
    const timer = setTimeout(() => void request("preview"), 0);
    return () => {
      clearTimeout(timer);
      active.current?.abort();
    };
  }, [request]);
  const settings = src
    ? { recipe: src.recipe, confirmed, stamp: src.stamp, filters: { priority, suppliers } }
    : {};
  return (
    <div className="coalition">
      <header>
        <p className="eyebrow">Private planning · Nonbinding</p>
        <h2>Build a production plan</h2>
        <p>No orders, bookings or reservations. Review a proposed recipe against the confirmed brief.</p>
        <button onClick={() => request("preview")}>Reload brief</button>
        <a href="/coalition-lab">Explore fictional examples</a>
      </header>
      {head > 0 && (
        <div className="tools">
          <button disabled={busy} onClick={() => request("read", { head })}>
            Open saved plan
          </button>
          <button disabled={busy} onClick={() => request("refresh", { head })}>
            Refresh saved evidence
          </button>
          <button
            disabled={busy}
            onClick={async () => {
              const r = await request("export", { head });
              if (!r?.current) return;
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(r.current, null, 2)], { type: "application/json" }),
              );
              a.download = "coalition-review.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            }}
          >
            Export saved plan
          </button>
          <button
            disabled={busy}
            onClick={async () => {
              if (window.confirm("Archive the latest revision?")) await request("archive", { head });
            }}
          >
            Archive plan
          </button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {threads.length > 0 && (
        <section>
          <h3>Unsent task inquiries</h3>
          {threads.map((id, i) => (
            <p key={id}>
              <a href={"/inquiries?side=buyer&id=" + id}>Review task draft {i + 1}</a>
            </p>
          ))}
        </section>
      )}
      {saved && (
        <section>
          <h3>Saved plan · revision {head}</h3>
          <a className="solid" href={"/simulation?brief=" + id + "&plan=" + head}>
            Simulate fulfillment
          </a>{" "}
          <a href={"/alternatives?brief=" + id + "&plan=" + head}>Find alternatives</a>
          <p>
            Prepare up to five task drafts. Each recipient sees its own work, specifications, location
            and quantity only after separate approval and internal delivery.
          </p>
          <button
            disabled={busy || saved.selection.length > 5}
            onClick={() => request("draft", { head })}
          >
            Draft task inquiries
          </button>
          <p>
            Saved {saved.savedAt} · checked {saved.asOf}
          </p>
          {saved.diff && (
            <p>
              Previous revision {saved.diff.revision} · assignments{" "}
              {saved.diff.assignmentsChanged ? "changed" : "unchanged"} · preferences{" "}
              {saved.diff.settingsChanged ? "changed" : "unchanged"}
              {saved.diff.units
                .filter((u) => u.previous !== u.current)
                .map((u) => (
                  <span key={u.id}>
                    <br />
                    {u.id} · {u.previous} → {u.current}
                  </span>
                ))}
            </p>
          )}
          <Inspector plan={saved.plan} currency={saved.graph.currency} />
        </section>
      )}
      {busy && (
        <p role="status">
          Checking current evidence…{" "}
          <button
            onClick={() => {
              active.current?.abort();
              wait(false);
            }}
          >
            Cancel
          </button>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {src && (
        <>
          <form
            key={epoch}
            className="panel block-pad"
            onChange={() => {
              mark(true);
              confirm(false);
              show(undefined);
            }}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const number = (k: string) => Number(f.get(k));
              const recipe: Recipe = {
                steps: (["Personalize", "Inspect", "Package", "Transport"] as const).filter((k) =>
                  f.has(k),
                ),
                assembly: f.has("assembly"),
                split: f.has("split"),
                multipleArrivals: f.has("multiple"),
                coordination: f.get("coordination") ? number("coordination") : null,
                lidRatio: number("lidRatio"),
                baseRatio: number("baseRatio"),
                yieldBps: number("yield"),
              };
              void request("preview", { recipe });
            }}
          >
            <h3>1 · Choose the required work</h3>
            <p>
              Brief revision {src.graph.revision} · {src.graph.quantity} {src.graph.unit} · {src.day} ·
              Plan revision {head || "unsaved"}
            </p>
            <div className="tools">
              {["assembly", "Personalize", "Inspect", "Package", "Transport", "split", "multiple"].map(
                (k) => (
                  <label key={k}>
                    <input
                      name={k}
                      type="checkbox"
                      defaultChecked={
                        k === "assembly"
                          ? src.recipe.assembly
                          : k === "split"
                            ? src.recipe.split
                            : k === "multiple"
                              ? src.recipe.multipleArrivals
                              : src.recipe.steps.some((s) => s === k)
                      }
                    />
                    {k === "assembly"
                      ? "Assemble lids and bases"
                      : k === "multiple"
                        ? "Allow separate arrivals"
                        : k === "split"
                          ? "Allow two interchangeable lots"
                          : k}
                  </label>
                ),
              )}
            </div>
            <div className="tools">
              {(["lidRatio", "baseRatio"] as const).map((k) => (
                <label key={k}>
                  {k === "lidRatio" ? "Lids" : "Bases"} per assembly
                  <input type="number" min="1" max="50" name={k} defaultValue={src.recipe[k]} />
                </label>
              ))}
              <label>
                Manufacturing yield · basis points
                <input
                  type="number"
                  name="yield"
                  min="1"
                  max="10000"
                  defaultValue={src.recipe.yieldBps}
                />
              </label>
              <label>
                Coordination · {src.graph.currency} minor units
                <input
                  type="number"
                  min="0"
                  name="coordination"
                  placeholder="Unknown"
                  defaultValue={src.recipe.coordination ?? ""}
                />
              </label>
            </div>
            <button disabled={busy} className="outline">
              Update proposed steps
            </button>
          </form>
          <section className="panel block-pad">
            <h3>2 · Review task graph</h3>
            <ol>
              {src.graph.tasks.map((t) => (
                <li key={t.id}>
                  <b>
                    {t.process} · {src.quantities[t.id]} {t.unit}
                  </b>
                  <p>
                    {t.inputs.map((p) => p.ratio + " × " + p.format).join(" + ") || "Start"} → {t.format}
                  </p>
                  <small>
                    {t.spec} · {t.location} · {t.split ? "Split allowed" : "One lot"}
                  </small>
                </li>
              ))}
            </ol>
            <details>
              <summary>Constraint coverage</summary>
              {src.graph.coverage.map((r) => (
                <p key={r.ref}>
                  {r.field} · {r.ref} · {r.required ? (r.task ?? "Unresolved") : "Optional"}
                </p>
              ))}
            </details>
            <div className="tools">
              {Array.from(new Map(src.options.map((o) => [o.supplier, o])).values()).map((o) => (
                <label key={o.supplier}>
                  <input
                    type="checkbox"
                    checked={suppliers.includes(o.supplier)}
                    onChange={(e) => {
                      choose(
                        e.target.checked
                          ? [...suppliers, o.supplier]
                          : suppliers.filter((x) => x !== o.supplier),
                      );
                      show(undefined);
                    }}
                  />
                  {o.name}
                </label>
              ))}
            </div>
            <p>Leave all suppliers unchecked to consider the available pool.</p>
            <label>
              Sort eligible alternatives by
              <select
                value={priority}
                onChange={(e) => {
                  sort(e.target.value as Priority);
                  show(undefined);
                }}
              >
                {priorities.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                disabled={dirty}
                checked={confirmed}
                onChange={(e) => {
                  confirm(e.target.checked);
                  show(undefined);
                }}
              />{" "}
              I reviewed these steps and assumptions against this revision
            </label>
            <button
              className="solid"
              disabled={busy || !confirmed}
              onClick={() => request("search", settings)}
            >
              Search plans
            </button>
          </section>
          {src.baseline.length > 0 && (
            <details>
              <summary>Whole-order offers · separate Phase 08 assessment</summary>
              {src.baseline.map(({ name, decision: d }, i) => (
                <p key={i}>
                  {name} · {d.eligible ? "Eligible" : "Not eligible"} · {d.state} ·{" "}
                  {display(d.upper ?? null, src.graph.currency)} upper cost
                </p>
              ))}
            </details>
          )}
          {result && (
            <Alternatives
              result={result}
              verify={async (choices) => !!(await request("compare", { ...settings, choices }))?.result}
              currency={src.graph.currency}
              busy={busy}
              save={(p) =>
                request("save", {
                  ...settings,
                  head,
                  choice: p.choice,
                  selection: p.assignments.map(({ id, count }) => ({ id, count })),
                })
              }
            />
          )}
          {result && (
            <p role="status">
              {result.coverage.evaluated} plans evaluated · {result.coverage.termination}
            </p>
          )}
        </>
      )}
    </div>
  );
}
