import { expect, it } from "vitest";
import { examples } from "../../demo/intent-examples";
import { compile } from "./compiler";

export const input = { id: "synthetic", now: "2026-12-16T12:00:00.000Z", text: "" };
const parse = (text: string) => compile({ ...input, text });
it.each([
  [0, "Custom gift boxes", 150, "Ahmedabad", 4500000],
  [1, "Custom T-shirts", 200, "Surat", 6000000],
  [2, "Printed packaging", 500, "Mumbai", undefined],
  [3, "Event printing", 1000, "", 800],
  [4, "Corporate merchandise", undefined, "", undefined],
  [5, "Generic procurement", 150, "", 3000000],
] as const)("extracts fixture %i", (i, category, n, city, price) => {
  const { fields: f } = parse(examples[i][1]);
  expect(f.category.value).toBe(category);
  expect(f.quantity.facts[0]?.count?.amount).toBe(n);
  expect(f.destination.value).toBe(city);
  expect(f.budget.facts[0]?.money?.paise).toBe(price);
});
it("captures language-specific terms", () => {
  const f = parse(
    "Mujhe 150 gift boxes chahiye. Budget 45k ke andar. Har box pe alag naam print karwana hai. 12 din mein delivery chahiye",
  );
  expect(f.languages).toContain("Hinglish");
  expect(f.fields.personalization.value).toBe("Yes");
  expect(f.fields.deadline.facts[0].date).toBe("2026-12-28");
  expect(f.fields.budget.facts[0].operator).toBe("<=");
});
it.each([
  "🎁  १५० गिफ्ट बॉक्स अहमदाबाद बजट ४५००० रुपये",
  "🎁\n૧૫૦ ગિફ્ટ બોક્સ જોઈએ છે અમદાવાદ બજેટ ૪૫૦૦૦ રૂપિયા છે",
])("preserves exact offsets %s", (text) => {
  const result = parse(text);
  expect(result.original).toBe(text);
  expect(result.fields.quantity.facts[0].count?.amount).toBe(150);
  expect(result.fields.destination.value).toBe("Ahmedabad");
  expect(result.fields.budget.facts[0].money?.paise).toBe(4500000);
  for (const c of result.constraints)
    for (const e of c.evidence) expect(text.slice(e.start, e.end)).toBe(e.text);
});
it.each([
  "Budget under ₹30,000 but minimum ₹40,000.",
  "Need exactly 150 boxes, at least 200 pieces.",
  "Delivery within 5 days, production starts after 10 days.",
  "No printing, but every box requires a printed name.",
  "150 boxes, minimum 200 boxes.",
])("prioritizes blocking conflicts %s", (text) => {
  const result = parse(text);
  expect(result.conflicts[0]?.severity).toBe("blocking");
  expect(result.questions[0].field).toBe(result.conflicts[0].fields[0]);
  expect(result.ready).toBe(false);
});
it("does not conflate base and total", () => {
  const r = parse("₹200 maximum per box, 150 boxes and a mandatory minimum total spend of ₹40,000.");
  expect(r.conflicts[0].severity).toBe("potential");
});
it("distinguishes exclusions and preferences", () => {
  const f = parse(
    "I do not need printing. No plastic packaging. Prefer eco-friendly materials. Delivery outside Ahmedabad is not acceptable",
  ).fields;
  expect(f.printing.value).toBe("Excluded");
  expect(f.exclusions.value).toContain("plastic");
  expect(f.material.value).toBe("");
  expect(f.destination.value).toBe("Ahmedabad");
  expect(f.preferences.facts[0].priority).toBe("preferred");
  expect(parse("Printing is optional").fields.printing.value).toBe("Optional");
});
it("keeps unknowns open and only asks for artwork when relevant", () => {
  const r = parse("150 premium gift boxes");
  expect(r.missing).toContain("dimensions");
  expect(r.applicable).not.toContain("artwork");
  expect(r.ambiguities[0].field).toBe("quality");
  expect(r.questions.length).toBeLessThanOrEqual(3);
  expect(parse(examples[0][1]).missing).toContain("artwork");
  expect(parse("🍏🍏").captured).toBe(0);
});
it("is deterministic and rejects invalid inputs", () => {
  expect(parse(examples[1][1])).toEqual(parse(examples[1][1]));
  expect(() => parse("  ")).toThrow();
  expect(() => parse("a".repeat(4001))).toThrow();
});
it("detects synthetic privacy risks locally", () => {
  expect(parse("Names: Ava, Dee. a@example.test 9000000001 Flat 2 UPI").privacy).toHaveLength(5);
});
