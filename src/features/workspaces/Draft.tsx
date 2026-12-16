"use client";
import { useRouter } from "next/navigation";
import { useTransition, useSyncExternalStore, useCallback, useEffect, useRef, useState } from "react";
import { perform, Failure, message, type Scope, type Saved } from "./client";

// Prevent typing into static markup before React can capture changes for autosave.
const subscribe = () => () => {};
export function Draft({
  scope,
  initial,
  privateDefault = true,
  personal = false,
}: {
  scope: Scope;
  initial?: Saved;
  privateDefault?: boolean;
  personal?: boolean;
}) {
  const router = useRouter();
  const [refreshing, refresh] = useTransition();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [text, setText] = useState(initial?.text ?? "");
  const [saved, setSaved] = useState(initial);
  const [privacy, setPrivacy] = useState(privateDefault);
  const [error, setError] = useState("");
  const [latest, setLatest] = useState<Saved>();
  const [submitting, setSubmitting] = useState(false);
  const [busy, setBusy] = useState(false);
  const request = useRef("");
  const lock = useRef(false);
  const navigating = useRef(false);
  const dirty = text !== (saved?.text ?? "");
  useEffect(() => {
    if (!dirty && !busy) return;
    const prevent = (e: Event) => {
      e.preventDefault();
    };
    window.addEventListener("relay:changing", prevent);
    const warn = (e: BeforeUnloadEvent) => {
      if (navigating.current) return;
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("relay:changing", prevent);
    };
  }, [dirty, busy]);
  const save = useCallback(
    async (analyze = false, copy = false) => {
      if (lock.current || !text.trim()) return;
      lock.current = true;
      setBusy(true);
      setSubmitting(analyze || copy);
      try {
        let item = copy ? undefined : saved;
        if (!item) {
          request.current ||= crypto.randomUUID();
          item = await perform<Saved>(scope, {
            type: "create",
            request: request.current,
            text,
            private: copy || privacy,
          });
          setSaved(item);
          if (item.text !== text) {
            setLatest(item);
            throw new Failure(409);
          }
        }
        if (item.text !== text || analyze) {
          item = await perform<Saved>(scope, {
            type: analyze ? "save" : "autosave",
            id: item.record.id,
            version: item.record.version,
            text,
          });
          setSaved(item);
        }
        request.current = "";
        setError("");
        setLatest(undefined);
        if (!analyze && !copy) refresh(() => router.refresh());
        if (analyze || copy) {
          navigating.current = true;
          location.replace("/requirements/" + item.record.id);
        }
      } catch (e) {
        setError(message(e));
        if (e instanceof Failure && e.status === 409 && saved && !copy) {
          try {
            setLatest(await perform<Saved>(scope, { type: "latest", id: saved.record.id }));
          } catch {
            setError("Access changed. Keep your text and check membership.");
          }
        }
      } finally {
        lock.current = false;
        setBusy(false);
        setSubmitting(false);
      }
    },
    [text, saved, privacy, scope, router, refresh],
  );
  useEffect(() => {
    if (!dirty || busy || error || latest || !text.trim()) return;
    const timer = setTimeout(() => void save(), 900);
    return () => clearTimeout(timer);
  }, [dirty, busy, error, latest, save, text]);
  return (
    <section className="panel block-pad">
      <h2>
        <label htmlFor="draft">What do you need?</label>
      </h2>
      <p className="muted">Drafts save automatically in this workspace. Analyze to create a revision.</p>
      <textarea
        id="draft"
        maxLength={4000}
        disabled={!ready || submitting}
        value={text}
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
        placeholder="Describe the product, quantity, budget and delivery date…"
      />
      {!personal && !saved && (
        <label>
          <input
            type="checkbox"
            checked={privacy}
            disabled={busy}
            onChange={(e) => setPrivacy(e.target.checked)}
          />{" "}
          Only visible to me
        </label>
      )}
      <p role="status" className="muted">
        {busy || refreshing
          ? "Saving…"
          : dirty
            ? "Unsaved changes"
            : saved
              ? "Saved · " + new Date(saved.record.updatedAt).toISOString()
              : "Up to 4,000 characters"}
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {latest ? (
        <div className="notice">
          <h3>Compare with latest saved version</h3>
          <p className="whitespace-pre-wrap">{latest.text}</p>
          <p>Your local text remains above. Select a version for each line before reapplying.</p>
          {Array.from(
            { length: Math.max(text.split("\n").length, latest.text.split("\n").length) },
            (_, i) => {
              const local = text.split("\n"),
                remote = latest.text.split("\n");
              return (
                local[i] !== remote[i] && (
                  <button
                    className="outline"
                    key={i}
                    onClick={() => {
                      local[i] = remote[i] ?? "";
                      setText(local.join("\n"));
                    }}
                  >
                    Use saved line {i + 1}
                  </button>
                )
              );
            },
          )}
          <button
            onClick={() => {
              setText(latest.text);
              setSaved(latest);
              setLatest(undefined);
              setError("");
              router.refresh();
            }}
          >
            Use latest
          </button>
          <button onClick={() => save(false, true)}>Save private copy</button>
          <button
            onClick={() => {
              setSaved(latest);
              setLatest(undefined);
              setError("");
            }}
          >
            Reapply local edits
          </button>
        </div>
      ) : (
        <div className="tools">
          <button disabled={busy || !text.trim()} onClick={() => save()}>
            {error ? "Retry" : "Save draft"}
          </button>
          <button className="solid" disabled={busy || !text.trim()} onClick={() => save(true)}>
            Analyze requirement
          </button>
        </div>
      )}
    </section>
  );
}
