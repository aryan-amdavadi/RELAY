import { expect, it } from "vitest";
import { draft } from "./draft";
import { negotiate } from "./negotiate";
import { example } from "../pricing/example";
it("uses only the selected proposal and static questions in unsent drafts", () => {
  const r = negotiate(
    { input: example(), stamp: "sensitive", entries: [], others: [example({ unitMinor: 21234 })] },
    { allow: ["unit"], request: { unit: 28000 }, maximum: 4412345 },
    JSON.stringify,
  );
  const text = draft(r, [r.rows[0].key]);
  expect(text).toContain("₹280.00");
  expect(text).not.toMatch(/sensitive|4412345|21234|212\.34|BATNA|approval|ceiling/);
  expect(() => draft(r, ["x"])).toThrow();
});

it("can request volume evidence without promising a concession or leaking limits", () => {
  const r = negotiate(
    { input: example(), stamp: "synthetic", entries: [], others: [] },
    {
      allow: ["unit", "quantity"],
      request: { unit: 24500, quantity: 160 },
      concessions: 1,
      maximum: 4466999,
    },
    JSON.stringify,
  );
  const row = r.rows.find((a) => a.delta.length === 2)!;
  const text = draft(r, [row.key]);
  expect(text).toContain("volume discounts for 160 units");
  expect(text).not.toMatch(/4466999|24500|245\.00/);
});
