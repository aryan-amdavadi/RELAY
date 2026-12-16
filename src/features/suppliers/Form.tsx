"use client";
import { useReady } from "./useReady";
import { useState } from "react";
import { perform, message } from "../workspaces/client";
import type { PortalContext } from "@/domain/suppliers/profile";
export type Field = [
  string,
  string,
  (string | readonly string[] | Record<string, string>)?,
  boolean?,
  string?,
];
export function Form({
  ctx,
  action,
  fields = [],
  values = {},
  extra = {},
  button,
  next,
  children,
}: {
  ctx: PortalContext;
  action: string;
  fields?: Field[];
  values?: Record<string, unknown>;
  extra?: object;
  button: string;
  next?: string;
  children?: React.ReactNode;
}) {
  const ready = useReady();
  const [status, set] = useState("");
  return (
    <form
      method="post"
      className="supply-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        set("Saving…");
        try {
          await perform(
            { org: ctx.org, actor: ctx.actor },
            {
              type: "supplier",
              version: ctx.version,
              payload: { action, ...extra, ...(fields.length ? { data } : {}) },
            },
          );
          if (next) location.assign(next);
          else location.reload();
        } catch (error) {
          set(message(error));
        }
      }}
    >
      {fields.map(([name, title, kind, required, hint]) => {
        const props = { name, required, defaultValue: String(values[name] ?? ""), placeholder: hint };
        return (
          <label key={name}>
            {title}
            {required ? " *" : ""}
            {typeof kind === "object" ? (
              <select {...props}>
                {(Array.isArray(kind) ? kind.map((k) => [k, k]) : Object.entries(kind)).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </select>
            ) : kind === "textarea" ? (
              <textarea {...props} />
            ) : (
              <input type={kind ?? "text"} {...props} />
            )}
          </label>
        );
      })}
      {children}
      <div className="tools">
        <button className="solid" disabled={!ready || status === "Saving…"}>
          {button}
        </button>
        <span role="status">{status}</span>
      </div>
    </form>
  );
}
