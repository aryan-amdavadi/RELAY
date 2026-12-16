"use client";
import { AnalysisPanel } from "./AnalysisPanel";
import { useState } from "react";
import type { Claim } from "@/domain/capabilities/schema";
import type { PortalContext } from "@/domain/suppliers/profile";
import { supplierDraft } from "@/domain/intelligence/supplier";
import { compile } from "@/domain/capabilities/compiler";
import { concepts } from "@/domain/intelligence/concepts";
import { message, perform } from "../workspaces/client";
import { useReady } from "../suppliers/useReady";
import "./review.css";
export function Supplier({
  ctx,
  id,
  version,
  spec,
}: {
  ctx: PortalContext;
  id: string;
  version: number;
  spec: Claim;
}) {
  const ready = useReady(),
    [status, set] = useState("");
  const { source, ...data } = spec;
  const text = source || spec.description || spec.name;
  const draft = supplierDraft(text),
    local = compile(text);
  const proposals: [string, string][] = [];
  if (local.suggestion && spec.taxonomy === "custom" && local.processes.length === 1)
    proposals.push(["taxonomy", local.suggestion.id]);
  for (const key of ["lead", "materials", "capacity", "exclusions", "regions"] as const)
    if (!spec[key] && local.fields[key]) proposals.push([key, local.fields[key]]);
  async function accept(key: string, value: string) {
    set("Saving…");
    try {
      await perform(
        { actor: ctx.actor, org: ctx.org },
        {
          type: "supplier",
          version: ctx.version,
          payload: { action: "claim", id, data: { ...data, [key]: value } },
        },
      );
      location.reload();
    } catch (e) {
      set(message(e));
    }
  }
  return (
    <details className="intel">
      <summary>Supplier copilot · review limitations</summary>
      <fieldset disabled={!ready || status === "Saving…"}>
        <p>Local analysis · {source ? "Original description" : "Saved specification"}</p>
        <p>{text}</p>
        {draft.warnings.map((w) => (
          <p key={w}>{w}</p>
        ))}
        {draft.facts.map((f, n) => (
          <p key={n}>
            {f.field} · <mark>{f.text}</mark> [{f.start}–{f.end}]
          </p>
        ))}
        <details>
          <summary>Inspect private Capability DNA</summary>
          <p>
            Schema 1 · v{version} · {spec.execution} · {spec.support}
          </p>
          <p>
            {concepts([spec.name, spec.products, spec.materials, spec.customization].join(", "))
              .map((m) => m.id)
              .join(" · ") || "No canonical concept found"}
          </p>
          <p>
            {spec.conditions || "Check dependencies"} · {spec.exclusions || "Check exclusions"}
          </p>
        </details>
        <h4>Passport checklist</h4>
        <p>
          {!spec.min || !spec.max
            ? "Order limits incomplete. Confirm both bounds in " + spec.unit + ". "
            : ""}
          {!spec.lead && "Specify lead time and its basis. "}
          {!spec.materials && "List compatible materials. "}
          {spec.execution === "UNKNOWN" && "Identify in-house or subcontracted work. "}
        </p>
        <p>
          Link existing evidence for this revision in the vault. Review publication scope separately. A
          new revision needs its own evidence review.
        </p>
        {proposals.map(([key, value]) => (
          <div className="tools" key={key}>
            <b>
              {key} → {value}
            </b>
            <button className="outline" onClick={() => accept(key, value)}>
              Save {key} suggestion
            </button>
          </div>
        ))}
        <p role="status">{status}</p>
      </fieldset>
      <AnalysisPanel
        scope={{ actor: ctx.actor, org: ctx.org }}
        id={id}
        version={ctx.version}
        preview={text}
        supplier
      />
    </details>
  );
}
