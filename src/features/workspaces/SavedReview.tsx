"use client";
import { useState } from "react";
import { Review } from "../intent/Review";
import { begin } from "@/domain/intent/versioning";
import type { Intent } from "@/domain/intent/schemas";
import { message, perform, type Scope } from "./client";
export function SavedReview({
  intent,
  scope,
  version,
}: {
  intent: Intent;
  scope: Scope;
  version: number;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <>
      {error && (
        <p role="alert">
          {error} <button onClick={() => location.reload()}>Review latest version</button>
        </p>
      )}
      <fieldset disabled={busy} className="min-w-0">
        <Review
          history={begin(intent)}
          back={() => document.querySelector("textarea")?.focus()}
          update={() => {}}
          persist={async (action) => {
            setBusy(true);
            try {
              await perform(scope, { ...action, id: intent.id, version });
              location.reload();
            } catch (e) {
              setError(message(e));
              setBusy(false);
              window.scrollTo(0, 0);
            }
          }}
        />
      </fieldset>
    </>
  );
}
