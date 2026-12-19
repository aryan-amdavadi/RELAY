import { afterAll, expect, it } from "vitest";
import { close } from "../../src/server/db";
import { resolve } from "../../src/server/discovery/context";
import { run } from "./helpers";
import { setup } from "./scout-fixtures";

afterAll(close);

it("derives discovery identity and confirmed scope from the locked workspace", async () => {
  const { a, s, x, cleanup } = await setup();
  const input = {
    id: crypto.randomUUID(),
    revision: 1,
    inquiryId: x.id,
    categories: ["supplier"],
    quantity: 150,
    unit: "boxes",
    permittedSources: ["inquiry", "authorized-suppliers"],
    permittedCapabilities: ["supplier.search"],
  };
  try {
    const context = await run(a, (c) => resolve(c, input, new Date("2026-12-16T00:00:00Z")));
    expect(context.actorId).toBe(a.uid);
    expect(context.inquiryId).toBe(x.id);
    expect(context.inquiryRevision).toBe(2);
    expect(context.source).toMatchObject({ inquiryId: x.id, revision: 2, quantity: 150, unit: "boxes" });
    await expect(run(s, (c) => resolve(c, input))).rejects.toThrow();
    await expect(run(a, (c) => resolve(c, { ...input, buyerId: a.uid }))).rejects.toThrow();
  } finally {
    await cleanup();
  }
});
