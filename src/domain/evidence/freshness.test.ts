import { expect, it } from "vitest";
import { freshness, proofStatus } from "./freshness";
it("uses separate injectable policy windows and invalidates stale claim revisions", () => {
  const now = new Date("2026-05-10"),
    r = {
      observed: new Date("2026-05-01"),
      expires: null,
      kind: "INDEPENDENTLY_VERIFIED",
      review: "ACCEPTED",
      metadata: { type: "Sample" },
    };
  expect(freshness(r, now, 7)).toBe("REVIEW_DUE");
  expect(freshness(r, now, 4)).toBe("STALE");
  expect(freshness(r, now, 90)).toBe("CURRENT");
  expect(proofStatus({ ...r, version: 2, revision: 1 }, now).state).toBe("UNKNOWN");
  expect(proofStatus({ ...r, expires: now }, now).state).toBe("EXPIRED");
  expect(proofStatus({ ...r, review: "REVOKED" }, now).state).toBe("UNKNOWN");
});
