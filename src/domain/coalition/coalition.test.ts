import { it, expect } from "vitest";
import { required, units, declaration } from "./model";
it("rounds BOM requirements up once with bounded exact quantities", () => {
  expect(required(150, 2, 9000)).toBe(334);
  for (const n of [75.5, 0, Infinity, Number.MAX_SAFE_INTEGER])
    expect(units.safeParse(n).success).toBe(false);
  expect(declaration.parse({}).parallel).toBeNull();
  expect(() => required(1000000, 4, 5000)).toThrow();
});
