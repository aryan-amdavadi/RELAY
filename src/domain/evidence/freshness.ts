export const intervals = { claim: 90, profile: 180, document: 60, machine: 30, availability: 7 };
export type Observation = {
  observed: Date;
  expires: Date | null;
  revision?: number;
  version?: number;
  review?: string;
  kind?: string;
};
export function freshness(r: Observation, now: Date, days = intervals.claim) {
  if (r.expires && r.expires <= now) return "EXPIRED";
  if (
    r.review === "REVOKED" ||
    r.kind === "DISPUTED" ||
    r.review === "REJECTED" ||
    r.revision !== r.version
  )
    return "STALE";
  const age = (now.getTime() - r.observed.getTime()) / 86400000;
  if (!Number.isFinite(age) || age < 0) return "UNKNOWN";
  if (age >= days * 2) return "STALE";
  if (age >= days || (r.expires && r.expires.getTime() - now.getTime() < 7 * 86400000))
    return "REVIEW_DUE";
  return "CURRENT";
}
export function proofStatus(r: Observation & { kind: string; metadata: { type: string } }, now: Date) {
  const days = r.metadata.type === "Machinery photograph" ? intervals.machine : intervals.document;
  const fresh = freshness(r, now, days);
  const state =
    r.kind === "DISPUTED"
      ? "DISPUTED"
      : fresh === "EXPIRED"
        ? "EXPIRED"
        : fresh !== "CURRENT"
          ? "UNKNOWN"
          : r.review === "ACCEPTED"
            ? r.kind
            : "SELF_DECLARED";
  return {
    fresh,
    state,
    until: new Date(
      Math.min(r.observed.getTime() + days * 86400000, (r.expires?.getTime() ?? Infinity) - 7 * 86400000),
    ).toISOString(),
  };
}
