import { keys, type Key } from "../procurement/categories";
import { compile } from "./compiler";
import { intentSchema, type Intent } from "./schemas";

type Action =
  | { type: "correct" | "answer"; field: Key; value: string }
  | { type: "defer"; field: Key }
  | { type: "confirm" | "edit" }
  | { type: "restore"; from: number };

export type Revision = {
  id: string;
  origin: Action["type"] | "analyze";
  timestamp: string;
  snapshot: Intent;
  changed: Key[];
  restoredFrom?: number;
};
export function difference(a: Intent, b: Intent) {
  return keys.filter(
    (k) =>
      a.fields[k].value !== b.fields[k].value ||
      a.corrections[k] !== b.corrections[k] ||
      a.deferred.includes(k) !== b.deferred.includes(k),
  );
}
export function begin(snapshot: Intent): Revision[] {
  return [
    {
      id: snapshot.id + "-1",
      origin: "analyze",
      timestamp: snapshot.created,
      snapshot,
      changed: keys.filter((k) => snapshot.fields[k].value),
    },
  ];
}

export function revise(history: readonly Revision[], action: Action, now: string): Revision[] {
  const current = history.at(-1)!.snapshot;
  let base = current;
  if (action.type === "restore") {
    const prior = history.find((r) => r.snapshot.revision === action.from);
    if (!prior) throw Error("Unknown revision.");
    base = prior.snapshot;
  }
  const deferred = new Set(base.deferred);
  const corrections = { ...base.corrections };
  if (action.type === "answer" || action.type === "correct") {
    corrections[action.field] = action.value.trim();
    deferred.delete(action.field);
    if (action.field === "printing") {
      deferred.delete("artwork");
      deferred.delete("personalization");
    }
    if (action.field === "category") deferred.clear();
  }
  if (action.type === "defer") deferred.add(action.field);
  // Relative expressions stay anchored to creation, including across midnight.
  const next = compile({ id: base.id, text: base.original, now: base.created }, corrections, [
    ...deferred,
  ]);
  next.revision = current.revision + 1;
  next.updated = now;
  if (action.type === "confirm") {
    if (!next.ready) throw Error("Resolve blocking issues and required details before confirming.");
    next.confirmed = true;
    for (const field of Object.values(next.fields))
      if (field.value) {
        field.verification = "confirmed";
        field.needsConfirmation = false;
      }
    next.constraints = next.constraints.map((c) => ({ ...c, confirmed: true }));
  }
  const snapshot = intentSchema.parse(next);
  return [
    ...history,
    {
      id: next.id + "-" + next.revision,
      timestamp: now,
      origin: action.type,
      changed: difference(current, next),
      snapshot,
      restoredFrom: action.type === "restore" ? action.from : undefined,
    },
  ];
}
