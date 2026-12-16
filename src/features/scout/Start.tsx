"use client";
import { useState } from "react";
import { call, url } from "./client";
import type { Scope } from "../workspaces/client";
import type { Target } from "../../domain/scout/planning";
export function Start({ scope, target, conflict }: { scope: Scope; target: Target; conflict: boolean }) {
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  return (
    <details>
      <summary>Plan with Scout</summary>
      <p>Only participating suppliers can receive internal inquiries. Planning sends nothing.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          wait(true);
          const f = new FormData(e.currentTarget);
          try {
            const r = await call<{ id: string }>(scope, "create", {
              target,
              campaign: f.get("campaign"),
              settings: { purpose: f.get("purpose") },
            });
            location.assign(url(r.id));
          } catch (e) {
            set((e as Error).message);
            wait(false);
          }
        }}
      >
        <label>
          Campaign
          <input required name="campaign" defaultValue="Supplier review" maxLength={80} />
        </label>
        <label>
          Inquiry purpose
          <select name="purpose">
            {(conflict
              ? ["CAPABILITY_CLARIFICATION"]
              : [
                  "REQUEST_FOR_QUOTATION",
                  "CAPABILITY_CLARIFICATION",
                  "COMMERCIAL_CLARIFICATION",
                  "AVAILABILITY_CONFIRMATION",
                  "DELIVERY_CONFIRMATION",
                ]
            ).map((k) => (
              <option key={k} value={k}>
                {k.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
        {conflict && <p>Known conflict. Clarification only.</p>}
        <button className="outline" disabled={busy}>
          Create inquiry draft
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
