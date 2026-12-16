import { it, expect } from "vitest";
import { check, decide, request, buyer, option, clock, checkSchema } from "./contracts";
const pass = check("quantity", "150", "150", "PASS", "within");
it("rejects invalid boundaries and never passes empty or soft-only input", () => {
  expect(request.safeParse({ action: "start", limit: -1 }).success).toBe(false);
  expect(buyer.safeParse({}).success).toBe(false);
  expect(clock.safeParse({ asOf: "bad", timeZone: "?" }).success).toBe(false);
  expect(checkSchema.parse(pass)).toEqual(pass);
  expect(decide([])).toBe("NEEDS_CONFIRMATION");
  expect(decide([{ ...pass, mandatory: false }])).toBe("NEEDS_CONFIRMATION");
  expect(decide([pass, { ...pass, mandatory: false, verdict: "FAIL" }])).toBe("COMPATIBLE");
  expect(decide([pass, { ...pass, verdict: "UNKNOWN" }])).toBe("NEEDS_CONFIRMATION");
  expect(
    decide([
      { ...pass, verdict: "FAIL" },
      { ...pass, verdict: "UNKNOWN" },
    ]),
  ).toBe("CONFLICT");
  expect(option.safeParse({ product: "box", finalOrderTotalMinor: 1.5 }).success).toBe(false);
});
