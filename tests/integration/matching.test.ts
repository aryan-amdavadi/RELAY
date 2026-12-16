import { it, expect, afterAll } from "vitest";
import { close } from "../../src/server/db";
import { fixture, run } from "./helpers";
import { studio } from "./portal";
import { write } from "../../src/server/services/requirements";
import { saveClaim } from "../../src/server/services/claims";
import { savePassport } from "../../src/server/services/passport";
import { publication } from "../../src/server/services/publication";
import { confirmed, hydrate } from "../../src/server/matching/sources";
afterAll(close);
const instant = { asOf: new Date().toISOString(), timeZone: "Asia/Kolkata" };
async function brief(identity?: Awaited<ReturnType<typeof fixture>>) {
  const a = identity ?? (await fixture());
  const text = "150 boxes in Ahmedabad under ₹45000 within 12 days";
  const id = await run(a, (c) =>
    write(c, { type: "create", text, private: true, request: crypto.randomUUID() }),
  );
  await run(a, (c) => write(c, { type: "save", id, version: 1, text }));
  await run(a, (c) => write(c, { type: "confirm", id, version: 2 }));
  return { a, id };
}
async function supplier(name = "Synthetic boxes") {
  const s = await studio();
  const pub = await run(s, async (c) => {
    await saveClaim(c, 9, {
      action: "claim",
      data: {
        name,
        products: "boxes",
        description: "Private fixture",
        support: "SUPPORTED",
        unit: "boxes",
        min: "1",
        max: "200",
        visibility: "MARKETPLACE_VISIBLE",
        status: "ACTIVE",
      },
    });
    await savePassport(c, 10, []);
    const {
      rows: [p],
    } = await c.db.query("select id from passport where org=$1", [c.org]);
    return p.id as string;
  });
  return { s, pub };
}
it("resolves exact authorized sources and rebuilds incompatible projections", async () => {
  const { a, id } = await brief(),
    b = await fixture(),
    { s, pub } = await supplier();
  await expect(run(b, (c) => confirmed(c, id, 2, 3, false))).rejects.toThrow();
  await expect(run(a, (c) => confirmed(c, id, 1, 3, false))).rejects.toThrow();
  await run(a, async (c) => {
    await c.db.query("update revision set dna='{}' where org=$1 and brief=$2", [c.org, id]);
    expect((await confirmed(c, id, 2, 3, true)).dna.revision).toBe(2);
  });
  const read = () => run(a, (c) => hydrate(c, [pub], instant));
  expect(await read()).toHaveLength(0);
  await run(s, async (c) => {
    await c.db.query("update passport set dna='{}' where org=$1", [c.org]);
    await publication(c, 11, { action: "publish", approved: true });
  });
  const rows = await read();
  expect(rows[0].dna).toHaveLength(64);
  expect(JSON.stringify(rows)).not.toContain("Private fixture");
  await run(s, (c) => publication(c, 12, { action: "unpublish" }));
  expect(await read()).toHaveLength(0);
});
import { poolFor, sorted, page } from "../../src/server/matching/pool";
import { demand } from "../../src/server/matching/map";
import { filters } from "../../src/domain/matching/contracts";
it("recovers sparse approved rows, deduplicates and pages stably", async () => {
  const { a, id } = await brief(),
    { s, pub } = await supplier("Sparse");
  await run(s, (c) => publication(c, 11, { action: "publish", approved: true }));
  try {
    await run(a, async (c) => {
      const b = demand((await confirmed(c, id, 2, 3, false)).intent);
      const { all } = await poolFor(c, { ...b, product: "unusual term" }, instant, 500);
      const visible = await c.db.query(
        `select s.id from supplier s join passport p on p.profile=s.id and s.org=p.org and s.published=p.version where s.managed and s.lifecycle='PUBLISHED' and s."optIn" and not s.private and jsonb_array_length(p."publicView"->'claims')>0`,
      );
      expect(all).toHaveLength(visible.rows.length);
      const [view] = await hydrate(c, [pub], instant);
      const actual = all.find((x) => x.ref === view.ref)!;
      expect(actual).toBeDefined();
      expect(actual.outcome).toBe("NEEDS_CONFIRMATION");
      const set = Array.from({ length: 21 }, (_, i) => ({ ...actual, ref: String(i) }));
      const rows = sorted([...set, ...set].reverse());
      expect(rows).toEqual(sorted(set));
      const f = filters.parse({}),
        one = page(rows, f, "run"),
        two = page(rows, f, "run", one.next!);
      expect([...one.rows, ...two.rows, ...page(rows, f, "run", two.next!).rows]).toEqual(rows);
      expect(() => page(rows, f, "another", one.next!)).toThrow();
      expect(() => page(rows, { ...f, sort: "name" }, "run", one.next!)).toThrow();
    });
  } finally {
    await run(s, (c) => publication(c, 12, { action: "unpublish" }));
  }
});
import { metadata, record, toggle } from "../../src/server/matching/records";
import { request } from "../../src/domain/matching/contracts";
it("persists only scoped references, rolls back and cascades from confirmation", async () => {
  const { a, id } = await brief(),
    b = await fixture();
  const x = request.parse({ id, revision: 2, version: 3, action: "save" });
  const item = { ref: "a".repeat(64), publication: 11 };
  const insert = async (c: Parameters<typeof toggle>[0]) => {
    await toggle(c, x, item);
    return record(c, x, metadata([], instant, false, x));
  };
  await expect(run(b, insert)).rejects.toThrow();
  await expect(
    run(a, async (c) => {
      await insert(c);
      throw Error("rollback");
    }),
  ).rejects.toThrow("rollback");
  await run(a, async (c) => {
    const count = async () =>
      Number((await c.db.query("select count(*) n from shortlist where org=$1", [c.org])).rows[0].n);
    expect(await count()).toBe(0);
    expect(await insert(c)).toEqual(await insert(c));
    expect(await count()).toBe(1);
    await c.db.query("delete from requirement where org=$1 and id=$2", [c.org, id]);
    expect(await count()).toBe(0);
    expect((await c.db.query("select id from match_run where org=$1", [c.org])).rowCount).toBe(0);
  });
});
import { matching } from "../../src/server/matching/service";
it("serializes duplicate submissions and hides withdrawn results on every operation", async () => {
  const label = "Fixture " + crypto.randomUUID();
  const { a, id } = await brief(),
    b = await fixture(),
    { s } = await supplier(label);
  await run(s, (c) => publication(c, 11, { action: "publish", approved: true }));
  const x = { id, version: 3, revision: 2, action: "start", filters: { capability: label } };
  const start = () => run(a, (c) => matching(c, x));
  const [one, two] = await Promise.all([start(), start()]);
  expect(one.run).toEqual(two.run);
  const next = { ...x, action: "read", run: one.run, state: one.state };
  await expect(run(b, (c) => matching(c, next))).rejects.toThrow();
  const item = one.rows.find((r) => r.label === label)!;
  expect(item.questions.length).toBeGreaterThan(0);
  const save = { ...next, action: "save", refs: [item.ref] };
  await run(a, (c) => matching(c, save));
  await run(a, (c) => matching(c, save));
  expect((await run(a, (c) => matching(c, next))).rows.find((r) => r.ref === item.ref)?.saved).toBe(true);
  await run(s, (c) => publication(c, 12, { action: "unpublish" }));
  const stale = await run(a, (c) => matching(c, next));
  expect(stale.stale).toBe(true);
  expect(JSON.stringify(stale)).not.toContain(item.ref);
  expect(JSON.stringify(stale)).not.toContain(item.label);
  await expect(run(a, (c) => matching(c, save))).rejects.toThrow();
  await expect(start()).rejects.toMatchObject({ status: 422 });
  expect((await run(a, (c) => matching(c, { ...x, filters: stale.filters }))).stale).toBe(false);
});
it("rolls back if a publication disappears while a run is being built", async () => {
  const { a, id } = await brief(),
    { s } = await supplier();
  await run(s, (c) => publication(c, 11, { action: "publish", approved: true }));
  await expect(
    run(a, (c) =>
      matching(
        c,
        { id, revision: 2, version: 3, action: "start" },
        () => new Date(),
        async () => {
          await run(s, (q) => publication(q, 12, { action: "unpublish" }));
        },
      ),
    ),
  ).rejects.toMatchObject({ status: 409 });
  expect(
    (await run(a, (c) => c.db.query("select id from match_run where org=$1", [c.org]))).rowCount,
  ).toBe(0);
});
it("binds a comparison and reference-only shortlist to the same revision", async () => {
  const { a, id } = await brief(),
    b = await fixture();
  const suppliers = [await supplier("Left configuration"), await supplier("Right configuration")];
  for (const { s } of suppliers)
    await run(s, (c) => publication(c, 11, { action: "publish", approved: true }));
  try {
    const x = { id, version: 3, revision: 2, action: "start" };
    const result = await run(a, (c) => matching(c, x));
    const refs = (
      await run(a, (c) =>
        hydrate(
          c,
          suppliers.map((v) => v.pub),
          instant,
        ),
      )
    ).map((v) => v.ref);
    const compare = { ...x, run: result.run, state: result.state, action: "compare", refs };
    expect((await run(a, (c) => matching(c, compare))).comparison.map((r) => r.ref)).toEqual(refs);
    await expect(run(b, (c) => matching(c, compare))).rejects.toThrow();
    await expect(run(a, (c) => matching(c, { ...compare, revision: 1 }))).rejects.toThrow();
    const add = { ...compare, action: "save", refs: [refs[0]] };
    await run(a, (c) => matching(c, add));
    const saved = () => run(a, (c) => matching(c, { ...x, filters: { saved: true } }));
    expect((await saved()).rows.map((r) => r.ref)).toEqual([refs[0]]);
    await run(a, (c) => matching(c, { ...add, action: "remove" }));
    expect((await saved()).shown).toBe(0);
  } finally {
    for (const { s } of suppliers) await run(s, (c) => publication(c, 12, { action: "unpublish" }));
  }
});
it("retains historical revision identities, never serves them as current", async () => {
  const { a, id } = await brief();
  const first = { id, action: "start", version: 3, revision: 2 };
  const old = await run(a, (c) => matching(c, first));
  await run(a, (c) =>
    write(c, { type: "correct", id, version: 3, field: "quantity", value: "250 boxes" }),
  );
  await expect(run(a, (c) => matching(c, first))).rejects.toThrow();
  await run(a, (c) => write(c, { type: "confirm", id, version: 4 }));
  const next = await run(a, (c) => matching(c, { ...first, revision: 4, version: 5 }));
  expect(next.history.map((r) => r.revision)).toEqual([4, 2]);
  await expect(
    run(a, (c) => matching(c, { ...first, revision: 4, version: 5, run: old.run, action: "read" })),
  ).rejects.toThrow();
});
import { team } from "../../src/server/services/teams";
import { workspace } from "../../src/server/services/access";
import { vi } from "vitest";
it("blocks draft runs, private owner access and former team members on direct calls", async () => {
  const owner = await fixture(),
    member = await fixture();
  const org = await run(owner, (c) => team(c, { type: "createOrg", name: "Synthetic team" }));
  const invite = await run(owner, (c) =>
    team(c, { type: "invite", email: member.email, role: "MEMBER" }),
  );
  await run(member, (c) => team(c, { type: "accept", id: invite }));
  const { id } = await brief(member);
  const start = { action: "start", id, revision: 2, version: 3 };
  const draft = await run(member, (c) =>
    write(c, { type: "create", text: "Synthetic draft", private: true, request: crypto.randomUUID() }),
  );
  await expect(
    run(member, (c) => matching(c, { ...start, id: draft, revision: 1, version: 1 })),
  ).rejects.toThrow();
  const first = await run(member, (c) => matching(c, start));
  const read = { ...start, action: "read", run: first.run, state: first.state };
  await expect(run(owner, (c) => matching(c, read))).rejects.toThrow();
  await run(owner, (c) => team(c, { type: "remove", id: member.uid }));
  for (const x of [
    read,
    { ...read, action: "history" },
    { ...read, action: "save", refs: ["a".repeat(64)] },
  ]) {
    await expect(workspace(member, String(org), (c) => matching(c, x))).rejects.toThrow();
    await expect(run(member, (c) => matching(c, x))).rejects.toThrow();
  }
});
it("rechecks midnight proof expiry on saved and fresh views, then omits suspended data", async () => {
  const label = "Scope " + crypto.randomUUID();
  const { a, id } = await brief(),
    { s } = await supplier(label);
  const midnight = new Date();
  midnight.setUTCDate(midnight.getUTCDate() + 1);
  midnight.setUTCHours(0, 0, 0, 0);
  const x = { id, action: "start", revision: 2, version: 3, filters: { capability: label } };
  const fetchMock = vi.spyOn(globalThis, "fetch").mockRejectedValue(Error("offline"));
  try {
    const before = await run(a, (c) => matching(c, { ...x, filters: {} }));
    await run(s, async (c) => {
      await c.db.query(
        `update passport set "publicView"=jsonb_set("publicView",'{claims,0,evidence}',$2::jsonb) where org=$1`,
        [
          c.org,
          JSON.stringify([
            { scope: "individual names", state: "VERIFIED", until: midnight.toISOString() },
          ]),
        ],
      );
      await publication(c, 11, { action: "publish", approved: true });
    });
    const call = (q: unknown, offset: number) =>
      run(a, (c) => matching(c, q, () => new Date(+midnight + offset)));
    const first = await call(x, -1),
      ref = first.rows[0].ref;
    expect(first.rows[0].evidence[0].state).toBe("VERIFIED");
    const read = { ...x, action: "read", run: first.run, state: first.state };
    const add = { ...read, action: "save", refs: [ref] };
    await call(add, -1);
    const saved = await call({ ...read, filters: { saved: true } }, 0);
    expect(saved.stale).toBe(true);
    expect(saved.rows[0]).toMatchObject({ saved: true, evidence: [{ state: "EXPIRED" }] });
    expect((await call(x, 0)).rows[0].evidence[0].state).toBe("EXPIRED");
    await expect(call(add, 0)).rejects.toMatchObject({ status: 409 });
    await run(s, (c) =>
      c.db.query(
        `update supplier set lifecycle='SUSPENDED',published=null,private=true,"optIn"=false where org=$1`,
        [c.org],
      ),
    );
    const after = await call(read, 1);
    expect(after.examined).toBe(before.examined);
    expect(JSON.stringify(after)).not.toContain(ref);
    expect(JSON.stringify(after)).not.toContain(label);
    expect((await call({ ...read, filters: { saved: true } }, 1)).shown).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  } finally {
    fetchMock.mockRestore();
  }
});
import { candidate } from "../../src/server/matching/map";
import { projection } from "../fixtures/publications";
import { resolve } from "../../src/server/matching/sources";
it("keeps unrelated limits and preferred materials out of hard contradictions", async () => {
  const { a, id } = await brief();
  const i = await run(a, async (c) => (await confirmed(c, id, 2, 3, false)).intent);
  i.fields.material.facts = [
    { ...i.fields.product.facts[0], field: "material", value: "cotton", priority: "preferred" },
  ];
  const b = demand(i);
  expect(b.material).toBeUndefined();
  const view = projection("Fictional textiles", "shirts", "Stitching", "50", "cotton");
  const t = { ...instant, asOf: view.updated };
  const p = resolve({ view, version: 1, schema: 1, publication: "synthetic", profile: "synthetic" }, t);
  const r = candidate(p, b, t);
  expect(r.outcome).toBe("NEEDS_CONFIRMATION");
  expect(r.checks.find((k) => k.dimension === "quantity")?.verdict).toBe("UNKNOWN");
  expect(r.checks.find((k) => k.dimension === "material")?.mandatory).toBe(false);
});
