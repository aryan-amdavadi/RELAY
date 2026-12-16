"use client";
import { useState, useRef } from "react";
import { tasks, type Task } from "@/domain/intelligence/contracts";
import { mode, type Mode } from "@/domain/intelligence/routing";
import type { Analysis } from "@/server/intelligence/analyze";
import { Failure, message, type Scope } from "../workspaces/client";
import { useReady } from "../suppliers/useReady";
export function AnalysisPanel({
  scope,
  id,
  version,
  preview,
  supplier = false,
}: {
  scope: Scope;
  id: string;
  version: number;
  preview: string;
  supplier?: boolean;
}) {
  const ready = useReady(),
    abort = useRef<AbortController | null>(null);
  const [selected, choose] = useState<Mode>("DETERMINISTIC"),
    [task, select] = useState<Task>(supplier ? "COMPILE_CAPABILITY" : "COMPILE_INTENT");
  const [result, set] = useState<Analysis>(),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  const external = selected !== "DETERMINISTIC";
  async function run() {
    wait(true);
    say("");
    set(undefined);
    const controller = (abort.current = new AbortController());
    try {
      const r = await fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          ...scope,
          id,
          version,
          preview,
          approved: external,
          task,
          mode: selected,
        }),
      });
      if (!r.ok) throw new Failure(r.status);
      set(await r.json());
    } catch (e) {
      say(controller.signal.aborted ? "Cancelled. Local analysis preserved." : message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <fieldset disabled={busy || !ready}>
        <h3>Second reading</h3>
        <div className="tools">
          <label>
            Processing mode
            <select
              value={selected}
              onChange={(e) => {
                choose(mode.parse(e.target.value));
                set(undefined);
              }}
            >
              {mode.options.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          {external && (
            <label>
              Purpose
              <select
                value={task}
                onChange={(e) => {
                  select(e.target.value as Task);
                  set(undefined);
                }}
              >
                {tasks
                  .filter((t) => t !== "GENERATE_EMBEDDINGS" && t.includes("CAPABILITY") === supplier)
                  .map((t) => (
                    <option key={t} value={t}>
                      {t.replaceAll("_", " ").toLowerCase()}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
        {external && (
          <>
            <p>
              External processing preview · OpenAI may receive only this saved description for the
              selected purpose. Remove private details first. Provider retention and usage costs may
              apply. <a href="/intelligence">Check consent and limits</a>
            </p>
            <p className="source">{preview}</p>
            <small>
              {selected === "HYBRID"
                ? "Compare each proposed field with local findings."
                : "Review structured suggestions separately."}{" "}
              One retry may occur on throttling.
            </small>
          </>
        )}
        <button className="outline" onClick={run}>
          {external ? "Approve preview and request analysis" : "Review locally"}
        </button>
      </fieldset>
      {busy && <button onClick={() => abort.current?.abort()}>Cancel request</button>}
      <p role="status">
        {busy ? "Analyzing…" : error || (result ? result.mode + " · " + result.reason : "")}
      </p>
      {result?.warnings.map((w) => (
        <p key={w}>{w}</p>
      ))}
      {result?.review.map(({ proposal: p, protection: g, outcome, certainty }, n) => (
        <article className="entry" key={n}>
          <b>
            {p.field} · {outcome}
          </b>
          <p>
            Suggested interpretation · {p.value} · {certainty}
          </p>
          {p.evidence ? (
            <p>
              Source <mark>{p.evidence.quote}</mark> [{p.evidence.start}–{p.evidence.end}]
            </p>
          ) : (
            <p>No valid source. Clarify before using.</p>
          )}
          {(result.mode === "HYBRID" || g.conflict) && (
            <p>Existing · {g.facts.map((f) => f.value).join(" / ") || "Unknown"}</p>
          )}
          <small>{g.reason} Review changes in the editor. Nothing was saved.</small>
        </article>
      ))}
    </section>
  );
}
