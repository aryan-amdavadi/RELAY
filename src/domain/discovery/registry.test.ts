import { describe, expect, it } from "vitest";
import { capabilities } from "./contracts";
import { getCapability, registry, validateCapabilityInput, validateCapabilityOutput } from "./registry";

const inquiry = "018f5c4a-4a1b-7c21-90ab-8b83afbd2202";

describe("discovery capability registry", () => {
  it("contains the complete explicit capability allowlist with bounded safe side effects", () => {
    expect(Object.keys(registry).sort()).toEqual([...capabilities].sort());
    for (const capability of Object.values(registry)) {
      expect(capability.version).toBe(1);
      expect(capability.sources.length).toBeGreaterThan(0);
      expect(["read-only", "pure-analysis", "advisory-only"]).toContain(capability.sideEffect);
      expect(capability.cancellation).toBe("between-tasks");
    }
  });

  it("validates bounded inputs and never accepts SQL, URLs or executable commands", () => {
    expect(validateCapabilityInput("supplier.search", { inquiryId: inquiry, inquiryRevision: 2, limit: 10 }).ok).toBe(true);
    expect(validateCapabilityInput("supplier.search", { inquiryId: inquiry, inquiryRevision: 2, limit: 1000 }).ok).toBe(false);
    expect(validateCapabilityInput("supplier.search", { inquiryId: inquiry, inquiryRevision: 2, sql: "select *" }).ok).toBe(false);
    expect(validateCapabilityInput("supplier.search", { inquiryId: inquiry, inquiryRevision: 2, url: "https://example.test" }).ok).toBe(false);
    expect(validateCapabilityInput("supplier.search", { inquiryId: inquiry, inquiryRevision: 2, command: "curl" }).ok).toBe(false);
  });

  it("rejects unknown capability registration and invalid output shapes", () => {
    expect(getCapability("source.registered-tool")).toBeNull();
    expect(validateCapabilityInput("source.registered-tool", {})).toEqual({ ok: false, reason: "unsupported-capability" });
    expect(validateCapabilityOutput("supplier.search", { records: [], truncated: false }).ok).toBe(true);
    expect(validateCapabilityOutput("supplier.search", { records: [{}], truncated: "no" }).ok).toBe(false);
  });
});
