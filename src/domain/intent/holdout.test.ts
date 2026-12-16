// Separate synthetic regression set. No production rule imports fixtures.
import { expect, it } from "vitest";
import { compile } from "./compiler";
import { budgets } from "./money";
import { dates } from "./dates";
import { quantities } from "./quantities";

const now = "2026-12-31T19:45:00.000Z";
const parse = (text: string) => compile({ id: "holdout", text, now });
it("isolates event, approval, production, dispatch and arrival", () => {
  const s =
    "Event on 2027-02-20, artwork approval by 2027-01-04, production in 1 week, dispatch by 2027-02-07, delivery before 2027-02-15";
  expect(dates(s, now).map((f) => [f.field, f.date])).toEqual([
    ["event", "2027-02-20"],
    ["approval", "2027-01-04"],
    ["production", "2027-01-08"],
    ["dispatch", "2027-02-07"],
    ["deadline", "2027-02-15"],
  ]);
});
it("does not use dispatch to satisfy a delivery deadline", () => {
  const r = parse("70 flyers, A5, dispatch tomorrow to Pune, under 18k");
  expect(r.missing).toContain("deadline");
  expect(r.fields.dispatch.facts[0].date).toBe("2027-01-02");
});
it("separates unrelated numbers", () => {
  const f = parse(
    "Order 7543. Need 1,200 flyers, 170 gsm, 2 colors in Pune by 2027-02-04. At most INR 18,000.",
  ).fields;
  expect(f.quantity.facts[0].count?.amount).toBe(1200);
  expect(f.budget.facts.map((x) => x.money?.paise)).toEqual([1800000]);
});
it("handles mixed script, exact source and alternate numerals", () => {
  const r = parse("📦  ૯૦ ગિફ્ટ બોક્સ in Surat, budget below 12 K. १० दिन");
  expect(r.languages).toEqual(["English", "Hindi", "Gujarati"]);
  expect(r.fields.budget.facts[0].operator).toBe("<");
  expect(r.fields.deadline.facts[0].date).toBe("2027-01-11");
  expect(r.fields.quantity.original).toContain("૯૦");
});
it("never creates a date from a rushed request", () => {
  const r = parse("Need cheap banners ASAP nearby, A3");
  expect(r.ambiguities.map((x) => x.field)).toEqual(expect.arrayContaining(["deadline", "preferences"]));
  expect(r.fields.deadline.facts).toEqual([]);
});
it.each([
  "CAD 50k",
  "EUR 5000",
  "$ 30 thousand",
  "JPY 1,50,000",
  "80k USD",
  "GBP 2 lakh",
  "€300 each",
  "USD 4,500.00",
])("keeps foreign prices out of INR %s", (s) => {
  expect(budgets(s)).toEqual([]);
});
it("does not turn an amount into an order size", () => {
  expect(quantities("₹ 250 boxes, INR 300 sets")).toEqual([]);
});
it("requires resolution of opposing lower and upper bounds", () => {
  const r = parse("80 packs to Mumbai between 2027-01-12 and 2027-01-06, up to ₹40000");
  expect(r.ready).toBe(false);
  expect(r.conflicts[0].fields).toEqual(["deadline"]);
});
it("does not propose individual prints for explicitly unprinted orders", () => {
  const r = parse("40 gift boxes, no printing, 4x6 cm, cardboard, under ₹9k, delivery in Pune tomorrow");
  expect(r.applicable).not.toContain("personalization");
  expect(r.ready).toBe(true);
});
it("preserves compatible measurements and avoids cross-unit prices", () => {
  const r = parse("2.5 kg, minimum 2000 g, ₹80 per box");
  expect(r.conflicts.some((c) => c.severity === "blocking")).toBe(false);
  expect(r.fields.budget.facts[0].money?.basePaise).toBeUndefined();
});
it("does not invent a missing count unit when manually corrected", () => {
  expect(() => compile({ id: "manual", text: "Need mugs", now }, { quantity: "35" })).toThrow();
});
it("keeps extraction bounded", () => {
  expect(() => parse("100 sets, ".repeat(150))).toThrow();
  expect(parse("a" + " ".repeat(3998) + "b").normalized).toBe("a b");
});
