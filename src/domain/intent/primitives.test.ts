import { it, expect } from "vitest";
import { quantities } from "./quantities";
import { dates } from "./dates";
import { budgets, deriveBase } from "./money";

const clock = "2026-12-15T19:30:00.000Z";
it.each(["₹45,000", "Rs. 45000", "INR 45000", "45k", "45 K", "45 thousand", "બજેટ ૪૫૦૦૦ રૂપિયા છે"])(
  "reads %s",
  (s) => {
    expect(budgets(s)[0].money?.paise).toBe(4500000);
  },
);
it.each([
  ["1.5 lakh", 15000000],
  ["1,50,000", 15000000],
  ["2 crore", 2000000000],
] as const)("scales %s", (s, p) => {
  expect(budgets(s)[0].money?.paise).toBe(p);
});
it("keeps operators distinct", () => {
  expect(budgets("Between ₹30,000 and ₹45,000").map((x) => x.operator)).toEqual([">=", "<="]);
  expect(budgets("Under ₹45,000, up to ₹50,000, around ₹300").map((x) => x.operator)).toEqual([
    "<",
    "<=",
    "~",
  ]);
  expect(budgets("around ₹100")[0].priority).toBe("preferred");
});
it("computes a base price without asserting all-in coverage", () => {
  const s = "₹300 per box for 150 boxes";
  expect(deriveBase(budgets(s)[0], quantities(s)[0]).money?.basePaise).toBe(4500000);
});
it.each([
  "₹0",
  "₹3.141",
  "USD 45k",
  "$100",
  "₹-200",
  "₹45,00",
  "₹99999999999999999",
  "150 boxes within 12 days",
])("rejects %s", (s) => expect(budgets(s)).toEqual([]));
it("preserves unit structure", () => {
  expect(quantities("5 packs of 20")[0].count).toMatchObject({ amount: 5, items: 100, packSize: 20 });
  expect(quantities("2.5 kg")[0].count).toMatchObject({ normalized: 2500, normalizedUnit: "g" });
  expect(quantities("10 dozen")[0].count?.items).toBe(120);
  expect(quantities("100-200 sets").map((x) => x.operator)).toEqual([">=", "<="]);
  expect(quantities("150 boxes, not 1500 boxes")).toHaveLength(1);
});
it("isolates dispatch, deadlines and ranges with a Kolkata clock", () => {
  expect(dates("dispatch tomorrow, arrival in 2 weeks", clock).map((x) => [x.field, x.date])).toEqual([
    ["dispatch", "2026-12-17"],
    ["deadline", "2026-12-30"],
  ]);
  expect(dates("from 18 Dec 2026 to December 20, 2026", clock).map((x) => x.date)).toEqual([
    "2026-12-18",
    "2026-12-20",
  ]);
  expect(dates("before 2027-01-11", clock)[0].operator).toBe("<");
  expect(dates("on or before 25/12/2026", clock)[0].operator).toBe("<=");
});
it.each(["by 01/02/2027", "within 5 business days", "by 2020-05-03", "31 Feb 2027"])("flags %s", (s) =>
  expect(dates(s, clock)[0].explanation).toBeTruthy(),
);
