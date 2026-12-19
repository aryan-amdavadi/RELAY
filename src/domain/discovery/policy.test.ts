import { describe, expect, it } from "vitest";
import { canExecute, evaluatePolicy } from "./policy";

const base = {
  authorized: true,
  tenantScoped: true,
  capability: "supplier.search",
  source: "authorized-suppliers",
  permittedCapabilities: ["supplier.search"],
  prohibitedCapabilities: [],
  permittedSources: ["authorized-suppliers"],
  requiredApproval: false,
  approvalGranted: false,
  evidenceSufficient: true,
  budgetAvailable: true,
  cancelled: false,
  sourceCurrent: true,
  commercialWithinScope: true,
  dataAllowed: true,
};

describe("discovery policy", () => {
  it("allows only a fully authorized, scoped, current and budgeted capability", () => {
    const decision = evaluatePolicy(base);
    expect(decision).toEqual({ outcome: "allowed", reason: "all-checks-passed" });
    expect(canExecute(decision)).toBe(true);
  });

  it.each([
    [{ authorized: false }, "denied", "unauthorized"],
    [{ tenantScoped: false }, "denied", "tenant-scope-missing"],
    [{ permittedCapabilities: [] }, "denied", "capability-not-permitted"],
    [{ prohibitedCapabilities: ["supplier.search"] }, "denied", "capability-prohibited"],
    [{ permittedSources: [] }, "denied", "source-not-permitted"],
    [{ dataAllowed: false }, "denied", "data-access-denied"],
    [{ commercialWithinScope: false }, "denied", "commercial-boundary-exceeded"],
    [{ requiredApproval: true }, "requires-approval", "approval-required"],
    [{ evidenceSufficient: false }, "insufficient-evidence", "evidence-insufficient"],
    [{ sourceCurrent: false }, "denied", "source-stale"],
    [{ budgetAvailable: false }, "budget-exhausted", "budget-exhausted"],
    [{ cancelled: true }, "cancelled", "cancelled"],
  ] as const)("fails closed when guard %o", (change, outcome, reason) => {
    const decision = evaluatePolicy({ ...base, ...change });
    expect(decision).toEqual({ outcome, reason });
    expect(canExecute(decision)).toBe(false);
  });

  it("does not evaluate malformed or unknown capability contracts as executable", () => {
    expect(evaluatePolicy({ ...base, capability: "arbitrary.sql" })).toEqual({
      outcome: "denied",
      reason: "unauthorized",
    });
    expect(canExecute(evaluatePolicy({ ...base, permittedCapabilities: ["supplier.search", "fake"] }))).toBe(false);
  });
});
