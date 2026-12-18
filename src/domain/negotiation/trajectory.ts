import { summary, type Entry } from "./rounds";
import type { Commercial } from "./normalize";
import type { Policy } from "./contracts";
import type { Fallback } from "./fallback";
import { interpret } from "./response";
export function trajectory(x: Commercial, p: Policy, entries: Entry[], capacity?: number) {
  const s = summary(entries);
  const seen = new Set<string>();
  let last = "",
    spent = 0,
    previous: number | null = x.terms.unitPrice;
  const timeline = entries.flatMap((r) => {
    if (!r.answer || !r.proposal) return [];
    const reply = interpret(x, r.config, r.proposal, r.answer, spent, capacity);
    const repeated = seen.has(r.choice!);
    seen.add(r.choice!);
    const value =
      reply.changed.unit ?? (reply.accepted.includes("unit") ? r.proposal.unit : null) ?? null;
    const movement = previous == null || value == null ? null : value - previous;
    if (value !== null) previous = value;
    const signature = JSON.stringify([r.choice, r.answer]);
    const stalled = signature === last;
    last = signature;
    spent += r.conceded;
    return [
      {
        proposal: r.proposal,
        reply,
        movement,
        repeated,
        stalled,
        spent,
        distance: value == null || p.request.unit === undefined ? null : value - p.request.unit,
      },
    ];
  });
  return {
    ...s,
    timeline,
    remaining: Math.max(0, p.concessions - s.spent),
    last: timeline.at(-1),
    expiry: x.validity,
  };
}
export function advise(
  x: Commercial,
  p: Policy,
  b: Fallback,
  t: ReturnType<typeof trajectory>,
  feasible: number,
  approval: boolean,
) {
  if (t.closed || t.rounds >= p.rounds || t.last?.reply.guidance === "Stop" || x.validity === "EXPIRED")
    return "Stop · closed, expired, rejected, withdrawn or round limit reached";
  if (t.last?.stalled) return "Hold · repeated proposal and unchanged reported response";
  if (t.last?.reply.guidance === "Clarify") return "Clarify · unresolved or conflicting reported terms";
  if (t.last?.reply.evaluation.fail.length)
    return "Walk away from the reported terms · boundary violation";
  if (b.stronger) return "Consider fallback · stronger scoped option before switching costs";
  if (!p.allow.length || !Object.keys(p.request).length)
    return "No counteroffer · no authorized changes";
  if (!feasible && approval) return "Request approval · a permitted change needs review";
  if (!feasible && (!x.valid || x.unknown.length)) return "Clarify · mandatory evidence missing";
  if (!feasible)
    return b.best
      ? "Hold · retain the current position"
      : "Walk away · no eligible path within the evaluated scope";
  return "Continue review · compare feasible proposals before any decision";
}
