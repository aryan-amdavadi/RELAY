"use client";
import { useReady } from "../suppliers/useReady";
import { useState } from "react";
import type { Candidate } from "@/server/intelligence/search";
import { perform, message, type Scope } from "../workspaces/client";
export function Semantic({ scope }: { scope: Scope }) {
  const ready = useReady();
  const [results, set] = useState<Candidate[]>(),
    [status, say] = useState("");
  return (
    <details className="panel block-pad">
      <summary>Search by concept</summary>
      <p>
        Find related published capabilities. Results show relevance only. Confirm exclusions, evidence and
        availability separately.
      </p>
      <form
        method="post"
        className="tools"
        onSubmit={async (e) => {
          e.preventDefault();
          const query = new FormData(e.currentTarget).get("query");
          set(undefined);
          say("Searching…");
          try {
            set(await perform(scope, { type: "semantic", query }));
            say("");
          } catch (err) {
            say(message(err));
          }
        }}
      >
        <label>
          Product, material or process
          <input name="query" required minLength={2} maxLength={500} placeholder="e.g. VDP" />
        </label>
        <button className="solid" disabled={!ready || status === "Searching…"}>
          Find capabilities
        </button>
      </form>
      <p role="status">
        {status ||
          (results?.length === 0
            ? "No related publications found."
            : results
              ? "Showing up to 25 published claims."
              : "")}
      </p>
      {results?.map((r) => (
        <article className="entry" key={r.id}>
          <h3>
            {r.supplier} · {r.process}
          </h3>
          <small>
            Passport v{r.version} · {r.support} · {r.fresh}
          </small>
          <p>
            {r.strategies.join(" + ")} in {r.fields.join(", ")} · {r.matched.join(", ")}
          </p>
          <p>
            {r.quantity} · {r.limits.join(" · ") || "Check restrictions directly"}
          </p>
          <small>Unknown or undisclosed · {[...r.missing, "current feasibility"].join(", ")}</small>
        </article>
      ))}
    </details>
  );
}
