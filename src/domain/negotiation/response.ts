import type { Commercial } from "./normalize";
import type { Answer } from "./rounds";
import type { Policy, Change } from "./contracts";
import { evaluate } from "./evaluate";
export function interpret(
  x: Commercial,
  p: Policy,
  proposal: Change,
  a: Answer,
  spent = 0,
  capacity?: number,
) {
  const conflicts = a.accepted.filter(
    (k) =>
      a.rejected.includes(k) ||
      proposal[k] === undefined ||
      (a.terms[k] !== undefined && a.terms[k] !== proposal[k]),
  );
  for (const k of a.rejected)
    if (
      !conflicts.includes(k) &&
      (a.state === "reported-assent" || proposal[k] === undefined || a.terms[k] !== undefined)
    )
      conflicts.push(k);
  const expired = a.state === "expired" || (!!a.until && a.until < x.input.now.slice(0, 10));
  const patch: Change = {
    ...Object.fromEntries(a.accepted.map((k) => [k, proposal[k]]).filter(([, v]) => v !== undefined)),
    ...a.terms,
  };
  const evaluation = evaluate(x, p, patch, spent, capacity);
  const unresolved = Object.keys(proposal).filter(
    (k) => ![...a.accepted, ...a.rejected, ...Object.keys(a.terms)].some((j) => j === k),
  );
  const stop = expired || a.state === "withdrawn" || a.state === "rejected";
  const guidance = stop
    ? "Stop"
    : conflicts.length ||
        unresolved.length ||
        a.rejected.length ||
        a.requires.length ||
        ["ambiguous", "conditional", "clarification"].includes(a.state)
      ? "Clarify"
      : evaluation.fail.length
        ? "Hold"
        : evaluation.status === "APPROVAL"
          ? "Request review"
          : evaluation.missing.length
            ? "Clarify"
            : "Verify independently";
  return {
    origin: "Buyer-entered representation · unverified",
    binding: false,
    state: a.state,
    accepted: a.accepted,
    rejected: a.rejected,
    changed: a.terms,
    requires: a.requires,
    unresolved,
    conflicts,
    expired,
    guidance,
    evaluation,
  };
}
