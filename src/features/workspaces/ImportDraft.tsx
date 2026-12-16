"use client";
import { useState, useRef } from "react";
import { message, perform, type Scope, type Saved } from "./client";
type Destination = Scope & { name: string; viewer: boolean };
export function ImportDraft({ text }: { text: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [where, setWhere] = useState<Destination | null>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef("");
  async function check() {
    setError("");
    setWhere(undefined);
    try {
      const response = await fetch("/api/workspace", { cache: "no-store" });
      setWhere(response.ok ? await response.json() : null);
    } catch {
      setError("Connection interrupted.");
    }
  }
  return (
    <>
      <button
        disabled={!text.trim()}
        onClick={() => {
          ref.current?.showModal();
          void check();
        }}
      >
        Import draft
      </button>
      <dialog ref={ref}>
        <div className="p-6 space-y-4">
          <h2>Import as a private draft</h2>
          <p>
            Only the description will be saved. No demo quotes, corrections or confirmations are
            included.
          </p>
          {where === null ? (
            <>
              <a href="/sign-in" className="underline" target="_blank" rel="noopener">
                Sign in in a new tab
              </a>{" "}
              <button onClick={check}>Check again</button>
            </>
          ) : where ? (
            where.viewer ? (
              <p>This workspace is read-only.</p>
            ) : (
              <button
                className="solid"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  request.current ||= crypto.randomUUID();
                  try {
                    const result = await perform<Saved>(
                      { org: where.org, actor: where.actor },
                      { type: "create", request: request.current, private: true, text },
                    );
                    location.assign(new URL("/requirements/" + result.record.id, location.origin));
                  } catch (e) {
                    setError(message(e));
                    setBusy(false);
                  }
                }}
              >
                Save privately in {where.name}
              </button>
            )
          ) : (
            <p>Checking workspace…</p>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="block" onClick={() => ref.current?.close()}>
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}
