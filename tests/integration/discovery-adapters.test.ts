import { afterAll, expect, it } from "vitest";
import { close } from "../../src/server/db";
import { readConfirmedInquiry, searchAuthorizedSuppliers } from "../../src/server/discovery/adapters";
import { run } from "./helpers";
import { setup } from "./scout-fixtures";

afterAll(close);

it("reads only confirmed inquiry facts and approved supplier snapshots", async () => {
  const { a, s, x, cleanup } = await setup();
  const goal = {
    id: crypto.randomUUID(),
    revision: 1,
    inquiryId: x.id,
    categories: ["supplier"],
    quantity: 150,
    unit: "boxes",
    permittedSources: ["inquiry", "authorized-suppliers"],
    permittedCapabilities: ["supplier.search"],
  };
  const input = { inquiryId: x.id, inquiryRevision: 2, limit: 10 };
  try {
    const inquiry = await run(a, (c) => readConfirmedInquiry(c, goal));
    expect(inquiry.records.some((record) => record.kind === "requirement" && record.title === "product")).toBe(true);
    expect(JSON.stringify(inquiry)).not.toContain("150 boxes in Ahmedabad under ₹45000");
    const suppliers = await run(a, (c) => searchAuthorizedSuppliers(c, goal, input));
    expect(suppliers.records.every((record) => record.kind === "supplier" && !("contact" in record))).toBe(true);
    expect(suppliers.records.every((record) => ["COMPATIBLE", "NEEDS_CONFIRMATION", "CONFLICT"].includes(record.status))).toBe(true);
    expect(suppliers.records.filter((record) => record.status === "COMPATIBLE").every((record) => record.attributes.checks.filter((check) => check.mandatory).every((check) => check.verdict === "PASS"))).toBe(true);
    await expect(run(s, (c) => readConfirmedInquiry(c, goal))).rejects.toThrow();
    await expect(run(a, (c) => searchAuthorizedSuppliers(c, goal, { ...input, inquiryRevision: 1 }))).rejects.toThrow();
  } finally {
    await cleanup();
  }
});
