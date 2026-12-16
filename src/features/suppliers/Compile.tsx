"use client";
import { useReady } from "./useReady";
import { useState } from "react";
import { compile } from "@/domain/capabilities/compiler";
import { Form, type Field } from "./Form";
import type { PortalContext } from "@/domain/suppliers/profile";
export function Compile({ ctx, editor }: { ctx: PortalContext; editor: Field[] }) {
  const ready = useReady();
  const [draft, set] = useState<ReturnType<typeof compile>>();
  return (
    <section className="panel block-pad">
      <h2>Describe a capability</h2>
      <p>
        Local extraction recognizes common English terms. Review each suggestion and add separate claims
        for other processes.
      </p>
      <form
        method="post"
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const raw = String(new FormData(e.currentTarget).get("source"));
          if (raw.trim()) set(compile(raw));
        }}
      >
        <label className="grid">
          Capability description
          <textarea
            required
            maxLength={4000}
            name="source"
            onChange={() => set(undefined)}
            placeholder="We manufacture rigid boxes. Minimum order is 100 boxes."
          />
        </label>
        <button disabled={!ready} className="outline">
          Compile description
        </button>
      </form>
      {draft && (
        <>
          <h3>Review extracted claims</h3>
          {draft.facts.map((f) => (
            <p key={f.field + f.start + f.value}>
              <mark>{f.text}</mark> · {f.field} · {f.start}–{f.end}
            </p>
          ))}
          <p>
            Suggested mapping · {draft.suggestion?.name ?? "Unknown"}. Confirm units, limits and
            exclusions before saving.
          </p>
          <Form
            ctx={ctx}
            action="claim"
            fields={editor}
            extra={{ source: draft.source, reviewed: true }}
            values={{
              ...draft.fields,
              taxonomy: draft.suggestion?.id ?? "custom",
              name: draft.suggestion?.name,
            }}
            button="Approve and save capability"
          >
            <label>
              <input type="checkbox" required /> I reviewed this specification
            </label>
          </Form>
        </>
      )}
    </section>
  );
}
