import { it, expect, afterAll } from "vitest";
import { fixture, run } from "./helpers";
import { close } from "../../src/server/db";
import { team } from "../../src/server/services/teams";
import { write, detail } from "../../src/server/services/requirements";
import { feed } from "../../src/server/services/summary";
afterAll(close);
it("isolates private activity and commits safe metadata atomically", async () => {
  const owner = await fixture(),
    member = await fixture();
  await run(owner, (c) => team(c, { type: "createOrg", name: "Test" }));
  const id = await run(owner, (c) => team(c, { type: "invite", email: member.email, role: "MEMBER" }));
  await run(member, (c) => team(c, { type: "accept", id }));
  const create = {
    type: "create",
    text: "Hidden test brief",
    private: true,
    request: crypto.randomUUID(),
  };
  const draft = await run(member, (c) => write(c, create));
  await expect(run(owner, (c) => detail(c, draft))).rejects.toThrow();
  expect((await run(owner, (c) => feed(c))).some((x) => x.kind === "Requirement created")).toBe(false);
  expect((await run(member, (c) => feed(c))).some((x) => x.kind === "Requirement created")).toBe(true);
  const logs = () =>
    run(owner, (c) =>
      c.db.query("select kind,resource from audit where org=$1 and kind='Requirement created'", [c.org]),
    );
  expect(JSON.stringify((await logs()).rows)).not.toContain(create.text);
  await expect(
    run(member, async (c) => {
      await write(c, { ...create, request: crypto.randomUUID() });
      throw Error("Abort fixture");
    }),
  ).rejects.toThrow();
  expect((await logs()).rowCount).toBe(1);
});
it("exports authored data only and refuses orphaned ownership", async () => {
  const { settings, exportData, erase } = await import("../../src/server/services/settings");
  const a = await fixture(),
    b = await fixture();
  const home = await run(a, async (c) => c.org);
  await run(a, (c) =>
    settings(c, {
      type: "settings",
      name: "Test",
      home,
      zone: "UTC",
      language: "Hindi",
      currency: "INR",
      privacy: "private",
    }),
  );
  await run(a, (c) =>
    write(c, { type: "create", private: true, text: "Synthetic", request: crypto.randomUUID() }),
  );
  expect((await run(a, exportData)).requirements).toHaveLength(1);
  expect((await run(b, exportData)).requirements).toHaveLength(0);
  await run(a, (c) => team(c, { type: "createOrg", name: "Fixture" }));
  await expect(run(a, erase)).rejects.toThrow();
  await run(b, erase);
  await expect(run(b, exportData)).rejects.toThrow();
});
it("denies viewers all brief mutations while allowing shared reads", async () => {
  const { library } = await import("../../src/server/services/library");
  const { history } = await import("../../src/server/services/requirements");
  const { workspace } = await import("../../src/server/services/access");
  const owner = await fixture(),
    viewer = await fixture();
  const org = await run(owner, (c) => team(c, { type: "createOrg", name: "Sharing" }));
  const id = await run(owner, (c) => team(c, { type: "invite", email: viewer.email, role: "VIEWER" }));
  await run(viewer, (c) => team(c, { type: "accept", id }));
  const create = {
    type: "create",
    text: "150 boxes in Ahmedabad under ₹45000 within 12 days",
    private: false,
    request: crypto.randomUUID(),
  };
  const shared = await run(owner, (c) => write(c, create));
  const hidden = await run(owner, (c) =>
    write(c, { ...create, private: true, request: crypto.randomUUID() }),
  );
  await run(owner, (c) => write(c, { type: "save", version: 1, id: hidden, text: create.text }));
  expect((await run(viewer, (c) => detail(c, shared))).text).toBe(create.text);
  await expect(run(viewer, (c) => write(c, create))).rejects.toThrow();
  await expect(
    run(viewer, (c) => write(c, { type: "archive", id: shared, version: 1 })),
  ).rejects.toThrow();
  await expect(run(viewer, (c) => history(c, hidden, 1, 1))).rejects.toThrow();
  const rows = await run(viewer, (c) =>
    library(c, { type: "list", query: "", sort: "updated", status: "", category: "", page: 1 }),
  );
  expect(rows.items.map((r) => r.id)).toEqual([shared]);
  await run(owner, (c) => team(c, { type: "remove", id: viewer.uid }));
  await expect(workspace(viewer, org!, (c) => detail(c, shared))).rejects.toThrow();
});
