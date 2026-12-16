"use client";
import { AnalysisPanel } from "./AnalysisPanel";
import { useState } from "react";
import { clarify } from "@/domain/intelligence/ambiguity";
import { changes, scenario } from "@/domain/intelligence/scenario";
import { concepts, registry } from "@/domain/intelligence/concepts";
import { labels } from "@/domain/procurement/categories";
import type { Intent } from "@/domain/intent/schemas";
import { message, perform, type Scope } from "../workspaces/client";
import { useReady } from "../suppliers/useReady";
import "./review.css";
export function Buyer({
  scope,
  intent: i,
  version,
  digest,
}: {
  scope: Scope;
  intent: Intent;
  version: number;
  digest: string;
}) {
  const ready = useReady();
  const [opened, open] = useState(false);
  const [status, set] = useState(""),
    [preview, show] = useState<ReturnType<typeof scenario>>();
  async function save(action: object) {
    set("Saving…");
    try {
      await perform(scope, { ...action, id: i.id, version });
      location.reload();
    } catch (e) {
      set(message(e));
    }
  }
  const questions = clarify(i);
  return (
    <details
      className="panel block-pad intel"
      onToggle={(e) => {
        if (e.target === e.currentTarget) open(e.currentTarget.open);
      }}
    >
      <summary>Procurement copilot · revision {i.revision}</summary>
      <fieldset disabled={!ready || status === "Saving…"}>
        <p className="eyebrow">
          Deterministic analysis ·{" "}
          {i.confirmed ? "Confirmed" : i.ready ? "Ready for review" : "Needs clarification"}
        </p>
        <p>
          {i.missing.length
            ? "Missing " + i.missing.map((k) => labels[k]).join(", ")
            : "Check the constraints and any conflicts before proceeding."}{" "}
          Changes create an unconfirmed revision.
        </p>
        <details>
          <summary>Inspect Intent DNA</summary>
          <small>Schema 1 · {digest}</small>
          {i.constraints.map((f) => (
            <p key={f.id}>
              <b>{labels[f.field]}</b> · {f.value} · {f.priority} · {f.method}{" "}
              {f.evidence.map((e) => (
                <mark key={e.start}>
                  {e.text} [{e.start}–{e.end}]
                </mark>
              ))}
            </p>
          ))}
          {concepts(i.original).map((m) => (
            <p key={m.id}>
              {m.term} → {registry.find((c) => c.id === m.id)?.description} ({m.method})
            </p>
          ))}
          <p>
            Mandatory terms constrain an order. Preferences guide a choice. A per-unit base amount
            excludes unconfirmed charges.
          </p>
        </details>
        {i.conflicts.map((c, k) => (
          <p key={k}>
            {c.severity} · {c.reason} {c.resolution}
          </p>
        ))}
        {opened &&
          questions.map((q) => (
            <form
              className="entry"
              key={q.field}
              method="post"
              onSubmit={(e) => {
                e.preventDefault();
                void save({
                  type: "answer",
                  field: q.field,
                  value: new FormData(e.currentTarget).get("answer"),
                });
              }}
            >
              <small>
                {q.level} · {labels[q.field]}
              </small>
              <label>
                {q.prompt}
                {q.options.length ? (
                  <select name="answer" required defaultValue="">
                    <option disabled value="">
                      Choose…
                    </option>
                    {q.options.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                ) : (
                  <input name="answer" required maxLength={300} />
                )}
              </label>
              <div className="tools">
                <button className="outline">Record answer</button>
                {["Unknown", "Not applicable", "Decide later"].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => save({ type: "defer", field: q.field, reason })}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </form>
          ))}
        <small>Deferrals leave mandatory questions unresolved.</small>
        <h3>Explore a change</h3>
        <form
          className="tools"
          method="post"
          onChange={() => show(undefined)}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            try {
              show(
                scenario(
                  i,
                  data.get("field") as (typeof changes)[number],
                  String(data.get("value")),
                  i.updated,
                ),
              );
              set("");
            } catch {
              show(undefined);
              set("Enter a different value with a valid unit, amount or date.");
            }
          }}
        >
          <label>
            Scenario field
            <select name="field">
              {changes.map((k) => (
                <option key={k} value={k}>
                  {labels[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Hypothetical value
            <input name="value" required maxLength={300} placeholder="e.g. under ₹40,000" />
          </label>
          <button className="outline">Preview change</button>
        </form>
        {preview && (
          <div className="entry">
            <p>
              {preview.before || "Unknown"} → <b>{preview.after}</b>
            </p>
            <p>
              {preview.ready ? "Ready for review" : "Needs clarification"} ·{" "}
              {preview.missing.map((k) => labels[k]).join(", ")} {preview.conflicts.join(" ")}
            </p>
            <p>{preview.impact}</p>
            <button className="solid" onClick={() => save(preview.action)}>
              Adopt as unconfirmed revision
            </button>
          </div>
        )}
        <p role="status">{status}</p>
      </fieldset>
      <AnalysisPanel scope={scope} id={i.id} version={version} preview={i.original} />
    </details>
  );
}
