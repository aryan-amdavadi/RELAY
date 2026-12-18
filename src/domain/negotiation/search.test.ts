import { expect, it } from "vitest";
import { search } from "./search";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
it("bounds and deduplicates proposals with repeated unchanged terms", () => {
  const x = normalize(example()),
    p = policy.parse({
      allow: ["quantity", "unit", "days"],
      request: { quantity: 150, unit: 28000, days: 10 },
    });
  const r = search(x, p, "a", JSON.stringify);
  expect(r.items.length).toBe(3);
  expect(search(x, { ...p, budget: 1 }, "a", JSON.stringify).termination).toBe("EXHAUSTED");
  expect(search(x, p, "a", JSON.stringify, () => true).items).toEqual([]);
});
