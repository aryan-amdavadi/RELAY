import { expect, it } from "vitest";
import { remaining, declaration, type Plan } from "./planning";
const day = "2026-12-16";
const entry: Plan = {
  ...declaration.parse({
    capability: crypto.randomUUID(),
    from: day,
    to: day,
    unit: "boxes",
    period: "working day",
    quantity: 500,
    kind: "Effective",
  }),
  revision: 1,
  bottleneck: "shared",
  observed: day,
};
const calc = (...entries: Plan[]) => remaining([entry, ...entries], entry.capability, 1, day);
it("subtracts only compatible commitments", () => {
  expect(calc({ ...entry, kind: "Commitment", quantity: 350 })?.remaining).toBe(150);
  expect(calc({ ...entry, kind: "Planning hold", unit: "kg" })).toBeNull();
});
it("refuses to double count shared bottlenecks or stale rates", () => {
  expect(calc({ ...entry, capability: "other" })).toBeNull();
  expect(remaining([entry], entry.capability, 2, day)).toBeNull();
});
import { schedule, availability, calendar } from "./calendar";
import { localDate } from "./planning";
it("uses civil days and handles missing schedules, closures and partial capacity", () => {
  const w = {
    ...schedule.parse({
      capability: entry.capability,
      kind: "Working days",
      days: "3",
      from: day,
      to: day,
      start: "08:00",
      end: "18:00",
    }),
    revision: 1,
    zone: "Asia/Kolkata",
    observed: day,
  };
  expect(availability([entry], [], entry.capability, 1, day)).toBe("Unknown");
  expect(availability([entry], [w], entry.capability, 1, day)).toBe("Available by declaration");
  expect(availability([entry], [w, { ...w, kind: "Maintenance" }], entry.capability, 1, day)).toBe(
    "Unavailable",
  );
  expect(
    availability([entry, { ...entry, kind: "Commitment", quantity: 100 }], [w], entry.capability, 1, day),
  ).toBe("Partially committed");
  expect(calendar("2024-02-28", 2)[1]).toBe("2024-02-29");
  expect(localDate(new Date("2026-12-15T19:00Z"), w.zone)).toBe(day);
});
