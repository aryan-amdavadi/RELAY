import { compile } from "../intent/compiler";
import type { Input, Intent } from "../intent/schemas";
import { response } from "./contracts";
export function buyerDraft(raw: Input | Intent, proposal?: unknown) {
  const intent = "original" in raw ? raw : compile(raw);
  const suggestions = response("COMPILE_INTENT").safeParse(proposal);
  const multiple =
    intent.fields.quantity.facts.length > 1 ||
    /\b(?:split|deliverables|respectively)\b/i.test(intent.original);
  return {
    intent,
    source: intent.original,
    revision: intent.revision,
    claims: suggestions.success ? suggestions.data.claims : [],
    warnings: [
      ...(multiple
        ? [
            "Review each deliverable separately. One order may not represent every quantity or destination.",
          ]
        : []),
      ...(proposal !== undefined && !suggestions.success
        ? ["Invalid interpretation. Showing local facts."]
        : []),
      "Check the original for uncaptured specifications before confirming.",
    ],
    complete: intent.ready,
    ambiguous:
      multiple ||
      !!intent.ambiguities.length ||
      intent.conflicts.some((x) => x.severity !== "information"),
  };
}
