import type { Claim } from "./contracts";
export type Origin =
  | "USER_EXPLICIT"
  | "SUPPLIER_EXPLICIT"
  | "DETERMINISTIC_EXTRACTION"
  | "AI_EXTRACTION"
  | "DETERMINISTIC_DERIVATION"
  | "AI_SUGGESTION"
  | "USER_CORRECTION"
  | "VERIFIED_EXTERNAL_EVIDENCE"
  | "UNKNOWN";
export type Source = { id: string; revision: number; source: string };
const boundary = (s: string, n: number) =>
  !(/[\uD800-\uDBFF]/.test(s.charAt(n - 1)) && /[\uDC00-\uDFFF]/.test(s.charAt(n)));
export function ground({ id, revision, source }: Source, c: Claim) {
  const { start, end, quote, value, field } = c;
  const exact =
    start >= 0 &&
    start < end &&
    end <= source.length &&
    boundary(source, start) &&
    boundary(source, end) &&
    source.slice(start, end) === quote;
  // Occurrence establishes the span only. Meaning and field assignment still need review.
  const literal = exact && quote.trim() === value.trim();
  const origin: Origin = literal ? "AI_EXTRACTION" : "AI_SUGGESTION";
  return {
    id,
    revision,
    field,
    value,
    normalized: value.normalize("NFC").trim(),
    origin,
    review: "PENDING" as const,
    evidence: exact ? { start, end, quote } : null,
    literal,
  };
}
