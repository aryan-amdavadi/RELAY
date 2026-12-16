"use client";
import { useState } from "react";
import type { dashboard } from "@/server/intelligence/dashboard";
import { tasks } from "@/domain/intelligence/contracts";
import { perform, message, type Scope } from "../workspaces/client";
import { useReady } from "../suppliers/useReady";
import "./review.css";
export function Settings({ scope, info }: { scope: Scope; info: Awaited<ReturnType<typeof dashboard>> }) {
  const { p, manage, model, rows, day, month } = info;
  const ready = useReady(),
    [status, set] = useState("");
  async function save(change: object) {
    set("Saving…");
    try {
      await perform(scope, { type: "intelligenceSettings", change });
      location.reload();
    } catch (e) {
      set(message(e));
    }
  }
  return (
    <>
      <section className="panel block-pad intel">
        <h2>Processing & consent</h2>
        <a href="/intelligence-lab">Open synthetic intelligence lab →</a>
        <b>{model ? "OpenAI · " + model : "External AI disabled or unconfigured"}</b>
        <p>
          Local analysis is the default. External processing requires a permitted task, budget, personal
          consent and approval of the source preview on each request. If unavailable, analysis stays
          local.
        </p>
        <p>
          OpenAI may receive your saved requirement or capability description. Review for private details.
          Provider retention terms apply. Revoking consent stops new requests and cannot recall past
          transmissions.
        </p>
        <p>
          Permitted tasks · {p.settings.tasks.join(", ") || "None"}. External embeddings are disabled.
        </p>
        <button
          className="outline"
          disabled={!ready || status === "Saving…"}
          onClick={() => save({ action: "consent", version: p.consentVersion, permitted: !p.permitted })}
        >
          {p.permitted ? "Revoke my consent" : "Allow reviewed external processing"}
        </button>
        <p role="status">{status}</p>
      </section>
      {manage && (
        <form
          method="post"
          className="panel block-pad intel"
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            void save({
              action: "policy",
              version: p.version,
              settings: {
                tasks: d.getAll("task"),
                daily: Number(d.get("daily")),
                monthly: Number(d.get("monthly")),
                userDaily: Number(d.get("userDaily")),
                request: Number(d.get("request")),
                complexOnly: d.has("complex"),
              },
            });
          }}
        >
          <h2>Workspace policy</h2>
          <p>
            Clear all tasks to prohibit external processing. Limits use micro-USD (1,000,000 = US$1). Zero
            blocks spending.
          </p>
          {tasks
            .filter((t) => t !== "GENERATE_EMBEDDINGS")
            .map((t) => (
              <div key={t}>
                <input
                  id={t}
                  type="checkbox"
                  name="task"
                  value={t}
                  defaultChecked={p.settings.tasks.includes(t)}
                />{" "}
                <label style={{ display: "inline" }} htmlFor={t}>
                  {t.replaceAll("_", " ").toLowerCase()}
                </label>
              </div>
            ))}
          <div>
            <input type="checkbox" id="complex" name="complex" defaultChecked={p.settings.complexOnly} />{" "}
            <label htmlFor="complex" style={{ display: "inline" }}>
              Skip simple, complete requests
            </label>
          </div>
          <div className="tools">
            {(["request", "userDaily", "daily", "monthly"] as const).map((k, n) => (
              <label key={k}>
                {["Per request", "Per person daily", "Workspace daily", "Workspace monthly"][n]}
                <input
                  type="number"
                  required
                  min={0}
                  max={1000000000}
                  name={k}
                  defaultValue={p.settings[k]}
                />
              </label>
            ))}
          </div>
          <button className="solid" disabled={!ready || status === "Saving…"}>
            Save processing policy
          </button>
        </form>
      )}
      <section className="panel block-pad intel">
        <h2>{manage ? "Workspace" : "Personal"} usage · current UTC month</h2>
        <p>
          Remaining policy allowance in micro-USD · {day} today{" "}
          {month !== null && " · " + month + " this month"}. Server limits also apply.
        </p>
        {!rows.length ? (
          <p>No external requests recorded.</p>
        ) : (
          <>
            <p>
              Estimates use provider token counts. Unknown costs retain the maximum reservation. Actual
              billing is unavailable.
            </p>
            {rows.map((r, n) => (
              <article className="entry" key={n}>
                <b>
                  {r.task} · {r.provider} / {r.model}
                </b>
                <p>
                  {r.requests} requests · {r.success} succeeded · {r.failed} failed with local fallback ·{" "}
                  {r.pending} unresolved
                </p>
                <p>
                  {r.tokens ?? "Unknown"} reported tokens · {r.estimate ?? "Unknown"} estimated micro-USD
                  · {r.held} held · median {r.median ?? "unknown"} ms
                </p>
              </article>
            ))}
            <a
              download="relay-usage.json"
              href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(rows))}
            >
              Export usage summary
            </a>
          </>
        )}
      </section>
    </>
  );
}
