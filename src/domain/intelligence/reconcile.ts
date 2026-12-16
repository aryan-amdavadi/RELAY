import type { Claim } from "./contracts";
import { guard, type Protected } from "./guardian";
import { ground, type Source } from "./provenance";
export type Certainty =
  "EXPLICIT" | "DERIVED" | "INFERRED" | "AMBIGUOUS" | "CONFLICTING" | "UNSUPPORTED" | "UNKNOWN";
export function reconcile(source: Source, facts: Protected[], claims: Claim[]) {
  return claims.map((c) => {
    const proposal = ground(source, c),
      protection = guard(facts, c);
    const multiple = claims.some((x) => x.field === c.field && x.value !== c.value);
    const outcome = !proposal.evidence
      ? "UNSUPPORTED"
      : protection.conflict
        ? "CONFLICT"
        : multiple
          ? "AMBIGUOUS"
          : protection.same
            ? "AGREEMENT"
            : proposal.literal
              ? "COMPLEMENTARY"
              : "NEEDS_REVIEW";
    const certainty: Certainty =
      outcome === "UNSUPPORTED"
        ? "UNSUPPORTED"
        : outcome === "CONFLICT"
          ? "CONFLICTING"
          : multiple
            ? "AMBIGUOUS"
            : proposal.literal
              ? "EXPLICIT"
              : "INFERRED";
    return { proposal, protection, outcome, certainty };
  });
}
