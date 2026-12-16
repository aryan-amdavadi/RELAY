import { it, expect } from "vitest";
import { verdict } from "./review";
it("requires current evidence and never revives revoked verification", () => {
  expect(verdict("INDEPENDENTLY_VERIFIED", "PENDING", false)).toBeNull();
  expect(verdict("DOCUMENT_SUPPORTED", "REVOKED", true)).toBeNull();
  expect(verdict("DISPUTED", "ACCEPTED", true)?.state).toBe("DISPUTED");
});
