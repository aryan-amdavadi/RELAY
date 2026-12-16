import { z } from "zod";
import { basis, remaining, type Plan } from "./planning";
export const schedule = basis
  .extend({
    kind: z.enum(["Working days", "Available", "Nonworking", "Holiday", "Maintenance", "Unavailable"]),
    days: z
      .string()
      .regex(/^[1-7](,[1-7])*$/)
      .default("1,2,3,4,5,6,7"),
    start: z.iso.time({ precision: -1 }),
    end: z.iso.time({ precision: -1 }),
  })
  .refine((s) => s.from <= s.to && s.start < s.end);
export type Window = z.infer<typeof schedule> & { revision: number; zone: string; observed: string };
export function calendar(start: string, n = 28) {
  const day = Date.parse(z.iso.date().parse(start));
  return Array.from({ length: Math.min(42, n) }, (_, i) =>
    new Date(day + i * 86400000).toISOString().slice(0, 10),
  );
}
export function availability(
  entries: Plan[],
  windows: Window[],
  id: string,
  revision: number,
  date: string,
) {
  const weekday = String(new Date(date).getUTCDay() || 7);
  const applicable = windows.filter(
    (w) =>
      w.capability === id &&
      w.revision === revision &&
      w.from <= date &&
      w.to >= date &&
      w.days.split(",").includes(weekday),
  );
  const window = applicable.find((w) => !["Working days", "Available"].includes(w.kind)) ?? applicable[0];
  const rate = remaining(entries, id, revision, date);
  if (!window) return "Unknown";
  if (!["Working days", "Available"].includes(window.kind)) return "Unavailable";
  if (!rate || rate.period !== "working day") return "Unknown";
  if (!rate.remaining) return rate.unavailable >= rate.declared ? "Unavailable" : "Fully committed";
  return rate.remaining < rate.declared ? "Partially committed" : "Available by declaration";
}
