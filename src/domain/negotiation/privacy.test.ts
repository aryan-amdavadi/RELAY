import { it, expect } from "vitest";
import { example } from "../pricing/example";
import { negotiate } from "./negotiate";
import { policy } from "./contracts";
import { draft } from "./draft";
it("conserves minor units and avoids duplicate or out-of-scope proposals across 32 inputs", () => {
  for (let i = 1; i <= 32; i++) {
    const unit = 20000 + i,
      source = example(),
      copy = structuredClone(source);
    const r = negotiate(
      { input: source, stamp: "secret", entries: [], others: [] },
      {
        allow: ["unit", "quantity", "days"],
        request: { unit, quantity: 150, days: 10 },
        maximum: unit * 150 - 1,
        budget: i,
      },
      JSON.stringify,
    );
    expect(new Set(r.rows.map((a) => a.key)).size).toBe(r.rows.length);
    expect(r.scope.evaluated).toBeLessThanOrEqual(i);
    for (const row of r.rows) {
      expect(row.cost.total).toBe((row.change.unit ?? 29000) * 150);
      expect(row.score).toBeNull();
    }
    expect(source).toEqual(copy);
  }
});
it("blocks hostile term names, excessive graphs, unsafe money, invalid weights and competitor leakage", () => {
  for (const patch of [
    { weights: { cost: 1 } },
    { maximum: 1e17 },
    { budget: 1e6 },
    { request: { "<script>": 1 } },
    { allow: ["unit", "unit"] },
  ])
    expect(policy.safeParse(patch).success).toBe(false);
  const x = example({ product: "<img onerror=attack>" }),
    s = { input: x, stamp: "secret", entries: [], others: [example({ unitMinor: 23123 })] };
  expect(() => negotiate({ ...s, others: Array(1001).fill(x) }, {}, JSON.stringify)).toThrow();
  const r = negotiate(s, { allow: ["unit"], request: { unit: 25550 } }, JSON.stringify);
  expect(draft(r, [r.rows[0].key])).not.toMatch(/23123|secret|attack|<img/);
  expect(() => draft(r, [r.rows[0].key, r.rows[0].key])).toThrow();
});
