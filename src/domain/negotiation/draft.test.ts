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
