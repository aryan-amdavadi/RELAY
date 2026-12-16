import { afterAll, expect, it } from "vitest";
import { close, pool } from "../../src/server/db";
import { studio } from "./portal";
import { fixture, run } from "./helpers";
import { profile, supplierCommand } from "../../src/server/services/portal";
import { saveClaim } from "../../src/server/services/claims";
import { team } from "../../src/server/services/teams";
import { savePassport, generate } from "../../src/server/services/passport";
import { publication } from "../../src/server/services/publication";
import { discover } from "../../src/server/services/discovery";
import { workspace } from "../../src/server/services/access";
import { graph } from "../../src/server/services/graph";
afterAll(close);
const data = {
  name: "Synthetic sample",
  status: "ACTIVE",
  visibility: "MARKETPLACE_VISIBLE",
  unit: "boxes",
  support: "SUPPORTED",
  setup: "confidential fixture",
};
it("rejects member publication, stale admin use and attempted escalation", async () => {
  const a = await studio(),
    b = await fixture();
  await run(a, (c) => saveClaim(c, 9, { data }));
  await run(a, (c) => savePassport(c, 10, []));
  const p = (await run(a, profile))!;
  const id = await run(a, (c) => team(c, { type: "invite", role: "MEMBER", email: b.email }));
  await run(b, (c) => team(c, { type: "accept", id }));
  await expect(
    run(b, (c) =>
      supplierCommand(c, {
        type: "supplier",
        version: 11,
        payload: { action: "publish", approved: true, role: "OWNER" },
      }),
    ),
  ).rejects.toThrow();
  await expect(run(b, (c) => generate(c, p, []))).rejects.toThrow();
  await run(a, (c) => team(c, { type: "role", role: "ADMIN", id: b.uid }));
  expect((await run(b, profile))?.id).toBe(p.id);
  await run(a, (c) => team(c, { type: "remove", id: b.uid }));
  await expect(workspace(b, p.org, (c) => graph(c, p))).rejects.toThrow();
  await expect(
    run(b, (c) => publication(c, 11, { action: "publish", approved: true })),
  ).rejects.toThrow();
});
it("enforces composite database ownership and rolls back publication with audit", async () => {
  const a = await studio(),
    b = await studio();
  const one = await run(a, (c) => saveClaim(c, 9, { data })),
    two = await run(b, (c) => saveClaim(c, 9, { data }));
  const p = (await run(a, profile))!;
  await expect(
    pool().query(
      "insert into process_edge(org,profile,capability,target,relation,version,details) values($1,$2,$3,$4,'DEPENDS_ON',1,'{}')",
      [p.org, p.id, one, two],
    ),
  ).rejects.toMatchObject({ code: "23503" });
  await run(a, (c) => savePassport(c, 10, []));
  await expect(
    run(a, async (c) => {
      await publication(c, 11, { action: "publish", approved: true });
      throw Error("intentional rollback");
    }),
  ).rejects.toThrow("intentional rollback");
  expect((await run(a, profile))?.published).toBeNull();
  expect(
    (
      await pool().query(
        "select id from audit where resource=$1 and kind='Approved passport published'",
        [p.id],
      )
    ).rowCount,
  ).toBe(0);
});
it("paginates visible rows only and excludes private snapshot fields", async () => {
  const a = await studio(),
    tag = crypto.randomUUID();
  await expect(
    run(a, async (c) => {
      for (let n = 0; n < 14; n++) {
        const visible = n < 11;
        const {
          rows: [{ id: org }],
        } = await c.db.query("insert into organization(name) values('Fixture') returning id");
        const {
          rows: [{ id }],
        } = await c.db.query(
          `insert into supplier(org,name,category,areas,managed,lifecycle,private,"optIn",published) values($1,'Hidden','Test','{}',true,$2,$3,$4,1) returning id`,
          [org, visible ? "PUBLISHED" : "ACTIVE_PRIVATE", !visible, visible],
        );
        await c.db.query(
          `insert into passport(org,profile,version,snapshot,"publicView") values($1,$2,1,$3,$4)`,
          [org, id, { secret: "private evidence" }, { name: tag + n, claims: [{ name: "Synthetic" }] }],
        );
      }
      const first = await discover(c, { name: tag }),
        second = await discover(c, { name: tag, page: 2 });
      expect(first.results).toHaveLength(10);
      expect(first.more).toBe(true);
      expect(second.results).toHaveLength(1);
      expect(second.more).toBe(false);
      expect(JSON.stringify(first)).not.toContain("private evidence");
      expect(new Set(first.results.concat(second.results).map((r) => r.name)).size).toBe(11);
      throw Error("discard fixture");
    }),
  ).rejects.toThrow("discard fixture");
});
import { internalCatalog } from "../../src/server/services/publication";
it("exposes only opted-in internal claims to ordinary members", async () => {
  const a = await studio(),
    b = await fixture();
  await run(a, (c) => saveClaim(c, 9, { data: { ...data, visibility: "WORKSPACE_ONLY" } }));
  await run(a, (c) =>
    saveClaim(c, 10, { data: { ...data, name: "Manager only", visibility: "PRIVATE" } }),
  );
  const id = await run(a, (c) => team(c, { type: "invite", role: "VIEWER", email: b.email }));
  await run(b, (c) => team(c, { type: "accept", id }));
  const rows = await run(b, internalCatalog);
  expect(rows).toHaveLength(1);
  expect(JSON.stringify(rows)).not.toMatch(/confidential|Private fixture|Manager only/);
  await expect(run(b, profile)).rejects.toThrow();
});
