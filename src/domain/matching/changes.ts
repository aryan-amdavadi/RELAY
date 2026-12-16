import type { Check, Verdict } from "./contracts";
import { explain } from "./explain";
type History = { publication: number; key: string; reasons: [string, Verdict, string][] };
export function changes(
  before: History | undefined,
  now: { publication: number; key: string; checks: Check[] },
) {
  if (!before) return [];
  const replaced = before.publication !== now.publication || before.key !== now.key;
  const lines = replaced ? ["The publication or option changed. Review current terms."] : [];
  for (const k of now.checks) {
    const old = before.reasons.find(([id]) => id === k.id);
    if (!old || old[1] !== k.verdict || old[2] !== k.reason)
      lines.push(
        k.dimension + " · " + (old && !replaced ? old[1] + " → " : "") + k.verdict + " · " + explain(k),
      );
  }
  return lines;
}
