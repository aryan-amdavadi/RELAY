"use client";
import { useReady } from "../suppliers/useReady";
import { useState, useRef, useEffect } from "react";
import { Menu, X } from "lucide-react";
import { perform, message, type Scope } from "./client";

export function Command({
  scope,
  action,
  children,
  submit,
  confirm,
  go,
}: {
  scope: Scope;
  action: object;
  children?: React.ReactNode;
  submit: string;
  confirm?: string;
  go?: string;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      method="post"
      className="tools"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || (confirm && !window.confirm(confirm))) return;
        setBusy(true);
        try {
          const data = Object.fromEntries(new FormData(e.currentTarget));
          const result = await perform<{ record?: { id: string } }>(scope, { ...action, ...data });
          location.assign(go === "detail" ? "/requirements/" + result.record!.id : (go ?? location.href));
        } catch (e) {
          setError(message(e));
          setBusy(false);
        }
      }}
    >
      {children}
      <button className="outline" disabled={busy}>
        {busy ? "Saving…" : submit}
      </button>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </form>
  );
}
function canLeave() {
  return window.dispatchEvent(new Event("relay:changing", { cancelable: true }));
}
export function SessionButton({ others = false }: { others?: boolean }) {
  const [notice, setNotice] = useState("");
  return (
    <>
      <button
        onClick={async () => {
          if (!others && !canLeave()) {
            setNotice("Save pending changes first.");
            return;
          }
          try {
            const result = await fetch("/api/auth/" + (others ? "revoke-other-sessions" : "sign-out"), {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: "{}",
            });
            if (!result.ok) throw Error();
            if (!others) location.replace(new URL("/sign-in", location.origin));
            else setNotice("Other sessions revoked.");
          } catch {
            setNotice("Could not update sessions. Retry.");
          }
        }}
      >
        {others ? "Sign out other sessions" : "Sign out"}
      </button>
      <small role="status">{notice}</small>
    </>
  );
}
export function Toolbar({
  scope,
  name,
  workspaces,
  children,
}: {
  scope: Scope;
  name: string;
  workspaces: { id: string; name: string }[];
  children: React.ReactNode;
}) {
  useEffect(() => {
    const revisit = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", revisit);
    return () => window.removeEventListener("pageshow", revisit);
  }, []);
  const ready = useReady();
  const drawer = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  return (
    <div className="workspace-top">
      <button className="drawer" aria-label="Open navigation" onClick={() => drawer.current?.showModal()}>
        <Menu />
      </button>
      <dialog ref={drawer}>
        <div className="p-5">
          <button aria-label="Close navigation" onClick={() => drawer.current?.close()}>
            <X />
          </button>
          {children}
        </div>
      </dialog>
      <select
        aria-label="Active workspace"
        disabled={!ready}
        value={scope.org}
        onChange={async (e) => {
          if (!canLeave()) {
            setError("Save pending changes first.");
            return;
          }
          try {
            await perform(scope, { type: "switch", id: e.target.value });
            location.assign(new URL("/dashboard", location.origin));
          } catch (e) {
            setError(message(e));
          }
        }}
      >
        {workspaces.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      <details>
        <summary>{name}</summary>
        <div className="panel">
          <a href="/settings">Settings</a>
          <SessionButton />
        </div>
      </details>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
