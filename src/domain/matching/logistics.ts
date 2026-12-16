import { check, type Buyer, type Option, type Clock, type Verdict } from "./contracts";
import { calendar } from "../capacity/calendar";
export function region(b: Buyer, o: Option) {
  const stops = [b.destination, ...b.additional];
  const service = stops.map((_, i) => (i ? o.otherStops[i - 1] : o.destinationServed) ?? "Unknown");
  const no = service.includes("NO"),
    yes = service.every((x) => x === "YES");
  return check(
    "region",
    stops.join(", "),
    stops.map((name, i) => name + " · " + service[i]).join(", "),
    no ? "FAIL" : yes ? "PASS" : "UNKNOWN",
    no ? "OUTSIDE_SERVICE" : yes ? "ALL_STOPS" : "SERVICE_UNKNOWN",
    { reference: "coverage / regions" },
  );
}
export function capacity(b: Buyer, o: Option) {
  const n = o.remainingForWindow,
    q = b.maximum ?? b.quantity;
  const result = (v: Verdict, r: string) =>
    check(
      "capacity",
      q + " " + b.unit + " for production window",
      n == null ? "Unknown" : (o.lowerEstimate ? "at least " : "") + n + " " + (o.capacityUnit ?? b.unit),
      v,
      r,
      {
        operator: ">=",
        reference: "scoped remaining capacity",
        basis: "Net after commitments and downtime",
      },
    );
  if (n == null || !o.capacityCurrent)
    return result("UNKNOWN", n == null ? "CAPACITY_MISSING" : "CAPACITY_STALE");
  if ((o.capacityUnit ?? b.unit) !== b.unit || b.extra.some((e) => e.field === "order scope"))
    return result("UNKNOWN", "CAPACITY_SCOPE");
  if (n < q)
    return o.lowerEstimate || (b.maximum && b.range !== "ALL" && n >= b.quantity)
      ? result("UNKNOWN", "LOWER_ESTIMATE")
      : result("FAIL", "CAPACITY_SHORT");
  return result("PASS", "CAPACITY_FITS");
}
export function remaining(effective: number, committed: number, downtime: number) {
  if (![effective, committed, downtime].every((n) => Number.isSafeInteger(n) && n >= 0)) return null;
  return Math.max(0, effective - committed - downtime);
}
export function workingEnd(start: string, days: number, weekdays: number[], closures: string[]) {
  if (!Number.isInteger(days) || days < 1) return null;
  for (const d of calendar(start, 42)) {
    if (closures.includes(d) || !weekdays.includes(new Date(d).getUTCDay() || 7)) continue;
    if (--days === 0) return d;
  }
  return null;
}
function local(value: string, zone: string) {
  if (value.length === 10) return value;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  return ["year", "month", "day"].map((k) => parts.find((p) => p.type === k)!.value).join("-");
}
export function delivery(b: Buyer, o: Option, c: Clock) {
  const { earliestArrival: a, latestArrival: z } = o,
    t = b.arriveBy;
  const result = (v: Verdict, r: string) =>
    check(
      "delivery",
      t ?? "Clarify arrival",
      a || z ? (a ?? "?") + " – " + (z ?? "?") : "Unknown",
      v,
      r,
      {
        operator: b.strictDeadline ? "<" : "≤",
        basis: "Arrival · " + c.timeZone,
        reference: "arrival interval",
      },
    );
  if (!t || (!a && !z)) return result("UNKNOWN", "ARRIVAL_MISSING");
  if (t.length > 10 && [a, z].some((x) => x?.length === 10)) return result("UNKNOWN", "DAY_PRECISION");
  const compare = (s: string) =>
    t.length === 10 ? local(s, c.timeZone).localeCompare(t) : Date.parse(s) - Date.parse(t);
  if (
    a &&
    z &&
    (a.length === 10 || z.length === 10
      ? local(a, c.timeZone) > local(z, c.timeZone)
      : Date.parse(a) > Date.parse(z))
  )
    return result("UNKNOWN", "INVALID_INTERVAL");
  const late = (s: string) => (b.strictDeadline ? compare(s) >= 0 : compare(s) > 0);
  if (a && late(a)) return result("FAIL", "LATE");
  if (z && !late(z)) return result("PASS", "ON_TIME");
  return result("UNKNOWN", "ARRIVAL_UNCERTAIN");
}
