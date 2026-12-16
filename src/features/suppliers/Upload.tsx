"use client";
import { useReady } from "./useReady";
import { useState } from "react";
import type { PortalContext } from "@/domain/suppliers/profile";
import { kinds } from "@/domain/evidence/input";
export function Upload({
  ctx,
  items,
  machines,
}: {
  ctx: PortalContext;
  items: Record<string, string>;
  machines: Record<string, string>;
}) {
  const ready = useReady();
  const [status, set] = useState("");
  return (
    <form
      method="post"
      className="supply-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = new FormData(e.currentTarget);
        for (const [k, v] of Object.entries(ctx)) body.set(k, String(v));
        set("Uploading…");
        try {
          const r = await fetch("/api/evidence", { method: "POST", body });
          if (r.ok) location.reload();
          else
            set(
              r.status === 409
                ? "Reload to review newer changes."
                : "Upload failed. Check permissions, dates, format and size.",
            );
        } catch {
          set("Storage unavailable. Please retry.");
        }
      }}
    >
      <label>
        Related capability
        <select name="capability">
          {Object.entries(items).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Related machine
        <select name="machine">
          <option value="">None</option>
          {Object.entries(machines).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Evidence type
        <select name="type">
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        Evidence description
        <input required name="description" />
      </label>
      <label>
        Source
        <input required name="source" />
      </label>
      <label>
        Issuer
        <input name="issuer" />
      </label>
      <label>
        Specific claim under review
        <input required name="scope" />
      </label>
      <label>
        Observed on
        <input type="date" required name="observed" />
      </label>
      <label>
        Expires on (UTC)
        <input required type="date" name="expires" />
      </label>
      <label>
        Private PNG file
        <input type="file" required accept="image/png" name="file" />
      </label>
      <div className="tools">
        <button disabled={!ready || status === "Uploading…"} className="solid">
          Upload evidence
        </button>
        <span role="status">{status}</span>
      </div>
    </form>
  );
}
