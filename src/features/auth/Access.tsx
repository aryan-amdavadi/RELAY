"use client";
import Link from "next/link";
import { useState } from "react";
export function Access({ signup = false }: { signup?: boolean }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="wrap">
      <form
        method="post"
        className="panel access mx-auto max-w-md p-7 space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const body = Object.fromEntries(new FormData(e.currentTarget));
          try {
            const r = await fetch("/api/auth/" + (signup ? "sign-up" : "sign-in") + "/email", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
            if (r.ok) {
              location.replace(new URL("/dashboard", location.origin));
              return;
            }
            setError(
              r.status === 429
                ? "Too many attempts. Try again later."
                : r.status === 503
                  ? "Service unavailable. Try again shortly."
                  : "Check your details or try signing in with a different email.",
            );
          } catch {
            setError("Connection interrupted. Please retry.");
          }
          setBusy(false);
        }}
      >
        <Link href="/" className="brand">
          RELAY
        </Link>
        <h2>{signup ? "Create your private workspace" : "Welcome back"}</h2>
        {signup && (
          <label>
            Display name
            <input required name="name" autoComplete="name" maxLength={80} />
          </label>
        )}
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required maxLength={254} />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={10}
            maxLength={128}
            required
          />
        </label>
        <p className="muted">Use at least 10 characters. No live email is sent.</p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="solid w-full" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
        </button>
        <a className="underline block" href={signup ? "/sign-in" : "/sign-up"}>
          {signup ? "Already registered? Sign in" : "Create an account"}
        </a>
        <Link href="/">Explore as guest →</Link>
      </form>
    </main>
  );
}
