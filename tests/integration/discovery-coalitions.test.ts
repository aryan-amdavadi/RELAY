import { afterAll, expect, it } from "vitest";
import { close } from "../../src/server/db";
import { discoverCoalitions } from "../../src/server/discovery/coalitions";
import { plans } from "../../src/server/coalition/plans";
import { run } from "./helpers";
import { setup } from "./scout-fixtures";

afterAll(close);

it("returns only hypothetical bounded coalition results and does not save plans", async () => {
  const { a, x, cleanup } = await setup();
  const goal = {
    id: crypto.randomUUID(),
    revision: 1,
    inquiryId: x.id,
    categories: ["coalition"],
    quantity: 150,
    unit: "boxes",
    permittedSources: ["inquiry", "authorized-suppliers", "published-capabilities"],
    permittedCapabilities: ["coalition.discover"],
    budget: { maxCandidates: 10 },
  };
  try {
    await expect(run(a,c=>discoverCoalitions(c,goal,{inquiryId:x.id,inquiryRevision:2,limit:10}))).rejects.toMatchObject({status:403});
    const allowed={...goal,permittedSources:[...goal.permittedSources,"coalitions"]};
    const result = await run(a, (c) => discoverCoalitions(c, allowed, { inquiryId: x.id, inquiryRevision: 2, limit: 10 }));
    expect(result.records.every((record) => record.kind === "coalition" && record.attributes.nonbinding === true)).toBe(true);
    expect(result.records.every((record) => ["HYPOTHETICAL_ELIGIBLE", "UNRESOLVED", "CONFLICT"].includes(record.status))).toBe(true);
    const state = await run(a, (c) => plans(c, { operation: "preview", id: x.id, recipe: {} }));
    expect(state.head).toBe(0);
  } finally {
    await cleanup();
  }
});
