import { useState, useRef } from "react";
import { ArrowLeft, ArrowRight, Check, History, Pencil, ShieldAlert } from "lucide-react";
import { keys, labels, registry, type Category, type Key } from "@/domain/procurement/categories";
import type { Intent } from "@/domain/intent/schemas";
import { difference, revise, type Revision } from "@/domain/intent/versioning";
import { toRequirement } from "@/domain/intent/requirement-adapter";
import { Editor } from "./Editor";

const groups: Record<string, Key[]> = {
  Product: ["category", "product"],
  Quantity: ["quantity"],
  Budget: ["budget"],
  Delivery: ["destination", "deadline", "dispatch", "production", "event", "approval"],
  Specifications: ["dimensions", "material", "construction", "color", "finishing", "packaging", "other"],
  Customization: ["customization", "printing", "personalization", "method", "artwork"],
  Preferences: ["quality", "preferences", "exclusions"],
};

function Evidence({ intent, active }: { intent: Intent; active: Key | null }) {
  const spans = active ? intent.fields[active].facts.flatMap((f) => f.evidence) : [];
  const ranges = spans.filter((s, i) => i === 0 || s.start >= spans[i - 1].end);
  return (
    <div className="source">
      {ranges.map((span, i) => {
        const before = intent.original.slice(ranges[i - 1]?.end ?? 0, span.start);
        return (
          <span key={i}>
            {before}
            <mark>{span.text}</mark>
          </span>
        );
      })}
      {intent.original.slice(ranges.at(-1)?.end ?? 0)}
      {active && (
        <small>
          {labels[active]} · {intent.fields[active].method}
          {!spans.length && " · No source quotation"}
        </small>
      )}
    </div>
  );
}

function HistoryPanel({ history, restore }: { history: Revision[]; restore: (from: number) => void }) {
  const current = history.at(-1)!.snapshot;
  const [number, setNumber] = useState(Math.max(1, current.revision - 1));
  const prior = history[number - 1];
  const changes = difference(prior.snapshot, current);
  return (
    <section className="panel history">
      <h2>Revision history</h2>
      <label>
        Compare with current revision
        <select value={number} onChange={(e) => setNumber(Number(e.target.value))}>
          {history.map((r) => (
            <option key={r.id} value={r.snapshot.revision}>
              Revision {r.snapshot.revision} · {r.origin}{" "}
              {r.restoredFrom ? "from " + r.restoredFrom : ""}
            </option>
          ))}
        </select>
      </label>
      <p>
        {new Date(prior.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST ·{" "}
        {prior.snapshot.confirmed ? "Confirmed" : "Draft"}
      </p>
      <h3>Changes since revision {number}</h3>
      {prior.snapshot.confirmed !== current.confirmed && (
        <p>{current.confirmed ? "Draft → Confirmed" : "Confirmed → Draft"}</p>
      )}
      {!changes.length && <p>No field changes.</p>}
      {changes.map((k) => (
        <p key={k}>
          <b>{labels[k]}</b> · {prior.snapshot.fields[k].value || "Unknown"}
          {prior.snapshot.deferred.includes(k) ? " (deferred)" : ""} →{" "}
          {current.fields[k].value || "Unknown"}
          {current.deferred.includes(k) ? " (deferred)" : ""}
        </p>
      ))}
      <details>
        <summary>Inspect previous brief</summary>
        <Summary intent={prior.snapshot} />
      </details>
      {number !== current.revision && (
        <button className="solid" onClick={() => restore(number)}>
          Restore as new revision
        </button>
      )}
    </section>
  );
}

function Summary({ intent }: { intent: Intent }) {
  return (
    <div className="summary">
      <p className="source">{intent.original}</p>
      {keys
        .filter((k) => intent.fields[k].value || intent.applicable.includes(k))
        .map((k) => (
          <div className="review-row" key={k}>
            <b>{labels[k]}</b>
            <span>
              {intent.fields[k].value || "Not specified"}
              <small>{[...new Set(intent.fields[k].facts.map((f) => f.priority))].join(", ")}</small>
            </span>
          </div>
        ))}
      {intent.ambiguities.map((a) => (
        <p key={a.field}>Open question · {a.prompt}</p>
      ))}
      {intent.conflicts.map((c, i) => (
        <p key={i}>
          {c.reason} {c.resolution}
        </p>
      ))}
    </div>
  );
}

type Props = { persist?:(action:Parameters<typeof revise>[1])=>void; history: Revision[]; update: (history: Revision[]) => void; back: () => void };
export function Review({ history, update, back, persist }: Props) {
  const intent = history.at(-1)!.snapshot;
  const editArea = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Key | null>(null);
  const [editing, setEditing] = useState<Key | null>(null);
  const [preview, setPreview] = useState(false);
  const [past, setPast] = useState(false);
  const [dismissed, setDismissed] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const blocking = intent.conflicts.filter((c) => c.severity === "blocking").length;
  const projection = intent.confirmed ? toRequirement(intent) : null;
  const category = intent.fields.category.value as Category;
  function act(action: Parameters<typeof revise>[1]) {
    try {
      const changed=revise(history,action,new Date().toISOString());
      if(persist)persist(action);else update(changed);
      setEditing(null);
      setActive(null);
      setPreview(false);
      setPast(false);
      setError("");
      return true;
    } catch {
      setError("Could not apply this change. Check the fields and try again.");
      return false;
    }
  }
  function edit(k: Key) {
    setActive(k);
    setEditing(k);
    requestAnimationFrame(() => editArea.current?.querySelector<HTMLElement>("input,select")?.focus());
    document.getElementById("review-source")?.scrollIntoView({ block: "start" });
  }
  const reviewing = preview || intent.confirmed;
  return (
    <section className="intent">
      <div className="flex flex-wrap justify-between gap-3">
        <button onClick={back}>
          <ArrowLeft /> Back to composer
        </button>
        {!persist && <button aria-expanded={past} onClick={() => setPast(!past)}>
          <History /> History · {intent.revision}
        </button>}
      </div>
      <h1>
        {intent.confirmed
          ? "Confirmed brief"
          : preview
            ? "Confirm your brief"
            : "Review your requirement"}
      </h1>
      <p className="muted my-3">
        {intent.languages.join(" · ") || "Language unclear"} · Local rules · Dates in Asia/Kolkata
      </p>
      {past && <HistoryPanel history={history} restore={(from) => act({ type: "restore", from })} />}
      {intent.privacy.length > 0 && dismissed !== intent.revision && (
        <div className="notice">
          <b className="flex items-center gap-2">
            <ShieldAlert /> Review sensitive details
          </b>
          Possible {intent.privacy.join(", ")}. {persist?"Saved in your workspace.":"Nothing has been sent."} Check your text before sharing.
          <button className="ml-3" onClick={() => setDismissed(intent.revision)}>
            Dismiss warning
          </button>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {reviewing ? (
        <div className="panel review-sheet">
          <h2>{intent.confirmed ? "Buyer confirmed" : "Check all details before confirming"}</h2>
          <p className="muted">No supplier quotes are attached. {persist?"Saved in this workspace. No messages sent.":"Nothing is saved or sent."}</p>
          <Summary intent={intent} />
          {projection && (
            <p className="muted">
              {projection.requirement
                ? "Core limits converted. Additional specifications still require supplier evidence."
                : "The full brief is retained. These terms cannot be compared using a single price and deadline."}
            </p>
          )}
          <div className="flex gap-4 flex-wrap mt-5">
            {intent.confirmed ? (
              <button className="solid" onClick={() => act({ type: "edit" })}>
                <Pencil /> Edit confirmed brief
              </button>
            ) : (
              <>
                <button className="solid" onClick={() => act({ type: "confirm" })}>
                  <Check /> Confirm requirement
                </button>
                <button onClick={() => setPreview(false)}>Continue editing</button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="review-layout">
          <div className="panel review-sheet" id="review-source">
            <div className="flex flex-wrap items-center justify-between">
              <h2>Extracted details</h2>
              <a href="#readiness" className="jump">
                Go to readiness ↓
              </a>
            </div>
            <p className="muted">
              Select a field to see its source. Check any wording the rules missed.
            </p>
            <Evidence intent={intent} active={active} />
            <div ref={editArea}>
              {editing && (
                <Editor
                  key={editing}
                  intent={intent}
                  field={editing}
                  close={() => setEditing(null)}
                  save={(value) => act({ type: "correct", field: editing, value })}
                />
              )}
            </div>
            {Object.entries(groups).map(([group, list]) => {
              const displayed = list.filter(
                (k) => expanded || intent.fields[k].value || intent.missing.includes(k),
              );
              return (
                displayed.length > 0 && (
                  <section key={group}>
                    <h3>{group}</h3>
                    {displayed.map((k) => {
                      const field = intent.fields[k];
                      return (
                        <div key={k} className="field">
                          <button
                            className="review-row"
                            aria-pressed={active === k}
                            onClick={() => {
                              setEditing(null);
                              setActive(k);
                              document
                                .getElementById("review-source")
                                ?.scrollIntoView({ block: "start" });
                            }}
                          >
                            <span>{labels[k]}</span>
                            <span>
                              {field.value || "Not specified"}
                              <small>
                                {field.verification}{" "}
                                {field.value &&
                                  "· " +
                                    field.method +
                                    " · " +
                                    [...new Set(field.facts.map((f) => f.priority))].join(", ")}
                              </small>
                              {field.facts.map(
                                (f, i) => f.explanation && <small key={i}>{f.explanation}</small>,
                              )}
                            </span>
                          </button>
                          <button
                            className="pencil"
                            aria-label={"Change " + labels[k]}
                            onClick={() => edit(k)}
                          >
                            <Pencil />
                          </button>
                        </div>
                      );
                    })}
                  </section>
                )
              );
            })}
            <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? "Show relevant fields" : "Show all fields"}
            </button>
          </div>
          <aside>
            <section className="panel review-sheet" id="readiness">
              <h2>Readiness</h2>
              <p role="status">
                {intent.captured} of {intent.applicable.length} applicable details captured
              </p>
              <progress
                aria-label="Information coverage"
                value={intent.captured}
                max={intent.applicable.length}
              />
              <p>
                {intent.missing.length} required missing · {blocking} blocking ·{" "}
                {intent.ambiguities.length} unclear
              </p>
              <p className="muted">
                {intent.ready ? "Ready for buyer confirmation" : "Buyer confirmation pending"}
              </p>
              {category && (
                <small>Relevant capabilities · {registry[category].capabilities.join(", ")}</small>
              )}
              {intent.conflicts.map((c, i) => (
                <div key={i} className="issue">
                  <b>
                    {c.severity} · {c.reason}
                  </b>
                  <p>{c.resolution}</p>
                  {c.evidence.map((e, j) => (
                    <small key={j}>“{e.text}”</small>
                  ))}
                  {c.severity !== "information" &&
                    c.fields.map((k) => (
                      <button key={k} onClick={() => edit(k)}>
                        Resolve {labels[k]}
                      </button>
                    ))}
                </div>
              ))}
              {intent.missing.map((k) => (
                <button key={k} className="chip" onClick={() => edit(k)}>
                  + {labels[k]}
                </button>
              ))}
              {intent.ambiguities.map((a) => (
                <button className="hint" key={a.field} onClick={() => edit(a.field)}>
                  Clarify {labels[a.field].toLowerCase()} <ArrowRight />
                </button>
              ))}
              <button
                className="solid w-full mt-4"
                disabled={!intent.ready}
                onClick={() => {
                  setPreview(true);
                  window.scrollTo(0, 0);
                }}
              >
                Review complete brief <ArrowRight />
              </button>
            </section>
            {intent.questions.length > 0 && (
              <section className="panel review-sheet">
                <h2>Clarify details</h2>
                {intent.questions.map((q) => (
                  <Editor
                    key={q.field + q.prompt}
                    field={q.field}
                    question={q}
                    intent={intent}
                    save={(value) => act({ type: "answer", field: q.field, value })}
                    defer={() => act({ type: "defer", field: q.field })}
                  />
                ))}
              </section>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
