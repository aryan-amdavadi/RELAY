import { it, expect } from "vitest";
import { gift } from "./gift";
import { replay, overlay } from "./scenario";
it("applies overlapping prerequisites once and leaves source facts intact", () => {
  const m = gift(),
    copy = structuredClone(m);
  expect(
    replay(m, {
      changes: [
        { task: "make0", delay: 24 },
        { task: "art", delay: 60 },
      ],
    }).result.arrivalH,
  ).toBe(264);
  expect(replay(m, { changes: [{ task: "art", delay: 24 }] }).result.arrivalH).toBe(240);
  expect(m).toEqual(copy);
  expect(() => overlay(m, { changes: [{ task: "art", duration: 0 }] })).toThrow();
});
it("retains unknown transit under a hypothetical and links facility closures", () => {
  const m = gift();
  m.tasks.at(-1)!.duration = null;
  m.tasks.find((t) => t.id === "print")!.facility = "factory";
  const s = overlay(m, {
    changes: [
      { task: "make0", outage: [10, 20], target: "facility" },
      { task: "deliver", assume: 48 },
    ],
  });
  expect(s.tasks.filter((t) => t.closed.length)).toHaveLength(2);
  expect(replay(s).result.status).toBe("UNRESOLVED");
});
