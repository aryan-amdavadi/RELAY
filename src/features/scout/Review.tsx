import type { View, Act } from "./client";
export function Review({ d, act }: { d: View; act: Act }) {
  if (!d.review) return null;
  const { plan: p, digest } = d.review,
    s = p.settings;
  return (
    <>
      <h3>
        Question coverage · {p.covered} of {p.open} open constraints
      </h3>
      <p>
        Coverage describes questions only. Matching decision · {p.outcome}. Supplier preference ·{" "}
        {d.review.preference}.
      </p>
      {p.matrix.map((k) => (
        <small key={k.id}>
          {k.id} · {k.status} · {k.reason.replaceAll("_", " ")}
        </small>
      ))}
      {["DRAFT", "APPROVED"].includes(d.state) && (
        <>
          {!d.visible.coalition && !d.delivered && (
            <details>
              <summary>Edit questions and disclosure</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void act("edit", {
                    settings: {
                      purpose: s.purpose,
                      city: f.has("city"),
                      deadline: f.has("deadline"),
                      specs: f.has("specs"),
                      budget: f.has("budget"),
                      due: f.get("due") || null,
                      edits: Object.fromEntries(p.asks.map((a) => [a.id, f.get("edit." + a.id)])),
                    },
                  });
                }}
              >
                <p>
                  Save to replace this draft and reset any approval. Change mandatory terms only in the
                  requirement editor and confirm a new revision.
                </p>
                {(["city", "deadline", "specs", "budget"] as const).map((k, i) => (
                  <label key={k}>
                    <input type="checkbox" name={k} defaultChecked={s[k]} /> Share{" "}
                    {
                      [
                        "delivery destinations",
                        "arrival deadline",
                        "specifications and preferences",
                        "maximum budget",
                      ][i]
                    }
                  </label>
                ))}
                <label>
                  Response due (UTC)
                  <input type="date" name="due" defaultValue={s.due ?? ""} />
                </label>
                {p.asks.map((a) => (
                  <label key={a.id}>
                    {a.category} question
                    <select name={"edit." + a.id} defaultValue={s.edits[a.id]}>
                      <option>Standard</option>
                      <option>Explain limitations</option>
                      <option>Provide breakdown</option>
                    </select>
                  </label>
                ))}
                <button className="outline">Save inquiry revision</button>
              </form>
            </details>
          )}
          <p>
            Only the saved preview below will be shared. Private notes, contact details, other quotations
            and files stay private.
          </p>
          <details open>
            <summary>Exact recipient preview</summary>
            <pre>{JSON.stringify(d.visible, null, 2)}</pre>
          </details>
          <button
            className="solid"
            onClick={() => act(d.state === "DRAFT" ? "approve" : "dispatch", { explicit: true, digest })}
          >
            {d.state === "DRAFT" ? "Approve exact inquiry" : "Send internal inquiry"}
          </button>
        </>
      )}
    </>
  );
}
export function Result({
  d,
}: {
  d: Pick<View, "current" | "visible" | "analysis" | "earlier" | "issues">;
}) {
  const r = d.current;
  return (
    <section className="entry">
      <h3>{d.visible.recipient}</h3>
      {d.earlier.map((e) => (
        <details key={e.number}>
          <summary>
            Prior response {e.number} · inquiry revision {e.revision}
          </summary>
          <p>Historical declaration. Check scope and validity before use.</p>
          {e.questions.map((q) => (
            <p key={q.id}>{q.prompt}</p>
          ))}
          <pre>{JSON.stringify(e.payload, null, 2)}</pre>
        </details>
      ))}
      {!r ? (
        <p>No active response</p>
      ) : (
        <>
          <p>
            Response {r.number} · inquiry revision {r.revision} · {String(r.created)} · supplier
            declaration
          </p>
          <p>
            Answered · {d.analysis?.claims.filter((a) => a.answered).length} of{" "}
            {d.analysis?.claims.length} on this revision
          </p>
          <p>Unresolved · {d.analysis?.unresolved.join(", ") || "None recorded"}</p>
          {d.analysis?.expired && <b>Expired response</b>}
          {r.payload.answers.map((a) => (
            <p key={a.id}>
              {a.id} · {a.state} · {a.value || "Unknown"} {a.condition} {a.evidence}
            </p>
          ))}
          <p>Limitations · {r.payload.limitations || "None supplied"}</p>
          {r.payload.quote ? (
            <>
              <b>Nonbinding · minor units</b>
              <pre>{JSON.stringify(r.payload.quote, null, 2)}</pre>
              <p>
                {r.payload.quote.terms
                  ? "Structured quotation · review the delivery basis, charges and expiry"
                  : d.analysis?.pricing?.complete
                    ? "Declared complete"
                    : "Pricing incomplete or expired"}
              </p>
            </>
          ) : (
            <p>Pricing unknown</p>
          )}
          {d.issues.map((i, n) => (
            <p key={n}>
              Review {i.id} · {i.why}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
