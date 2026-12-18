import { expect, it } from "vitest";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
it("preserves open charges, contradictions, validity and original evidence", () => {
  const x = example({}, { extras: [{ key: "freight", amount: null, disposition: "EXTRA" }] });
  const copy = structuredClone(x);
  expect(normalize(x).unknown).toContain("freight");
  expect(normalize(x).terms.deposit).toBeNull();
  expect(x).toEqual(copy);
  expect(normalize(example({ statedTotalMinor: 1 })).contradictions).toContain("TOTAL_MISMATCH");
  expect(normalize(example({ now: "2029-01-01T00:00:00Z" })).validity).toBe("EXPIRED");
  expect(() => normalize({ ...x, access: false })).toThrow();
});
