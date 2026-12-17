import { offer, access, type Offer } from "./contracts";
import { analyze, issue, withheld, type Decision } from "./analyze";
export function timing(x: Pick<Offer, "terms" | "now" | "expiry" | "responseEnd">) {
  const now = Date.parse(x.now),
    t = x.terms;
  const stop = (day: string, zone: "UTC" | "Asia/Kolkata") =>
    Date.parse(day + "T00:00:00" + (zone === "UTC" ? "Z" : "+05:30")) + 86400000;
  const end = t.end ? Date.parse(t.end) : null,
    day = x.expiry && t.timezone ? stop(x.expiry, t.timezone) : null;
  const cutoff = end ?? day;
  const start = t.start ? Date.parse(t.start) : null;
  if (x.responseEnd && now >= stop(x.responseEnd, "UTC")) return "EXPIRED";
  const expires = Math.min(cutoff ?? Infinity, x.responseEnd ? stop(x.responseEnd, "UTC") : Infinity);
  if ((day !== null && end !== null && day !== end) || (start !== null && start >= expires))
    return "VALIDITY_CONFLICT";
  if (now >= expires) return "EXPIRED";
  if (start !== null && now < start) return "NOT_YET_VALID";
  if (cutoff === null || (x.expiry && !t.timezone)) return "VALIDITY_UNKNOWN";
  return new Date(expires).toISOString();
}
export function assess(raw: unknown): Decision {
  if (
    raw &&
    typeof raw === "object" &&
    "access" in raw &&
    (raw.access === false || ("visible" in raw && raw.visible === false))
  )
    return {
      state: raw.access === false ? "DENY" : "OMIT",
      budget: "NOT_EVALUATED",
      eligible: false,
      reasons: [],
      issues: [],
    };
  const checked = offer.safeParse(raw);
  if (!checked.success) return withheld("REVIEW", "INVALID_AMOUNT");
  const x = checked.data,
    hidden = access(x);
  if (hidden)
    return { state: hidden, budget: "NOT_EVALUATED", eligible: false, reasons: [], issues: [] };
  if (!x.sameRevision || x.superseded)
    return withheld("STALE", !x.sameRevision ? "REVISION_CHANGED" : "SUPERSEDED");
  if (x.withdrawn) return withheld("INACTIVE", "WITHDRAWN");
  const expiry = timing(x);
  if (expiry === "EXPIRED" || expiry === "NOT_YET_VALID") return withheld("INACTIVE", expiry);
  if (expiry === "VALIDITY_CONFLICT") return withheld("REVIEW", expiry);
  if (x.quoteQuantity !== x.buyerQuantity || !x.scopeMatches)
    return withheld(
      "SCOPE_MISMATCH",
      x.quoteQuantity !== x.buyerQuantity ? "QUANTITY_MISMATCH" : "SPEC_MISMATCH",
    );
  const d = analyze(x);
  const add = (code: string) => {
    if (!d.reasons.includes(code)) {
      d.reasons.push(code);
      d.issues.push(issue(code));
    }
  };
  d.expiry = expiry === "VALIDITY_UNKNOWN" ? null : expiry;
  if (!d.expiry) add("VALIDITY_UNKNOWN");
  if (
    x.selected.some((key) => !x.terms.extras.some((c) => c.key === key && c.disposition === "OPTIONAL"))
  )
    add("OPTION_UNAVAILABLE");
  if (!x.terms.delivered) {
    add("DELIVERY_BASIS");
    if (d.state !== "REVIEW") {
      d.state = "REVIEW";
      d.lower = d.upper = null;
      d.budget = "NOT_EVALUATED";
    }
  }
  if (x.openCondition) add("CONDITION_OPEN");
  if (x.technical !== "PASS") add(x.technical === "FAIL" ? "TECHNICAL_CONFLICT" : "TECHNICAL_UNKNOWN");
  for (const key of ["availability", "region"] as const)
    if (x[key] !== "PASS") add(key.toUpperCase() + "_" + (x[key] === "FAIL" ? "CONFLICT" : "UNKNOWN"));
  const z = x.arrivalWindow,
    b = x.arrivalBy;
  const late = (a: string) => b !== null && (x.strictArrival ? a >= b : a > b);
  d.arrival =
    !b || !z || z[0] > z[1] ? "UNKNOWN" : late(z[0]) ? "FAIL" : late(z[1]) ? "UNKNOWN" : "PASS";
  if (d.arrival !== "PASS") add(d.arrival === "FAIL" ? "ARRIVAL_LATE" : "ARRIVAL_UNKNOWN");
  d.eligible = d.state === "EXACT" && (d.budget === "PASS" || d.budget === "NONE") && !d.issues.length;
  return d;
}
