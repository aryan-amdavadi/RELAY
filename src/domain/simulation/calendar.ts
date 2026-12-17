import { departure } from "./pickup";
import { type Task, horizon, window } from "./model";
type Pair = [number, number];
export function union(input: Pair[]) {
  const out: Pair[] = [];
  for (const r of input.map((x) => window.parse(x)).sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push(r);
  }
  return out;
}
export function available(t: Task) {
  let windows = union(t.windows);
  for (const [s, e] of union(t.closed)) {
    const next: Pair[] = [];
    for (const [a, b] of windows) {
      if (b <= s || a >= e) next.push([a, b]);
      else {
        if (a < s) next.push([a, s]);
        if (e < b) next.push([e, b]);
      }
    }
    windows = next;
  }
  return windows;
}
export function fit(t: Task, at: number, duration: number, precision: "hour" | "day") {
  const required = duration + t.setup,
    segments: Pair[] = [];
  let remaining = required;
  for (const [a, b] of available(t)) {
    let start = Math.max(at, a);
    if (precision === "day") start = Math.ceil(start / 24) * 24;
    if (!segments.length || t.policy === "restart") {
      const next = departure(t, start);
      if (next === null) return null;
      start = next;
    }
    if (start >= b) continue;
    const length = Math.min(remaining, b - start);
    if (length < remaining) {
      if (t.policy === "unknown") return null;
      if (t.policy === "continuous") continue;
      segments.push([start, b]);
      remaining = t.policy === "restart" ? required : remaining - length;
      continue;
    }
    segments.push([start, start + length]);
    return { start: segments[0][0], end: start + length, segments };
  }
  return null;
}
// Project actual elapsed hours into facility-local dates. Both occurrences of
// repeated hours are distinct instants. A skipped hour produces no interval.
export function shifts(
  start: string,
  zone: string,
  until: number,
  open: number,
  close: number,
  holidays: string[] = [],
  weekends = ["Sat", "Sun"],
) {
  if (
    !Number.isInteger(until) ||
    until < 1 ||
    until > horizon ||
    ![open, close].every((x) => Number.isInteger(x) && x >= 0 && x <= 24) ||
    open === close ||
    !/(Z|[+-]\d\d:\d\d)$/.test(start) ||
    !Number.isFinite(Date.parse(start))
  )
    throw Error("Invalid shift");
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    hourCycle: "h23",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const intervals: Pair[] = [];
  for (let i = 0; i < until; i++) {
    const p = Object.fromEntries(
      f.formatToParts(new Date(Date.parse(start) + i * 3600000)).map((x) => [x.type, x.value]),
    );
    const h = Number(p.hour);
    if (
      !weekends.includes(p.weekday) &&
      !holidays.includes([p.year, p.month, p.day].join("-")) &&
      (open < close ? h >= open && h < close : h >= open || h < close)
    )
      intervals.push([i, i + 1]);
  }
  return union(intervals);
}
