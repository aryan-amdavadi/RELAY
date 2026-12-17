import { expect, it, afterAll } from "vitest";
import { run } from "./helpers";
import { setup } from "./scout-fixtures";
import { create } from "../../src/server/scout/threads";
import { approve } from "../../src/server/scout/approval";
import { dispatch } from "../../src/server/scout/dispatch";
import { respond } from "../../src/server/scout/responses";
import { view } from "../../src/server/scout/desk";
import { close } from "../../src/server/db";
afterAll(close);
async function delivered() {
  const t = await setup();
  const d = await run(t.a, (c) =>
    create(c, { target: t.x, settings: { city: true, deadline: true, specs: true } }),
  );
  const proof = await run(t.a, (c) =>
    approve(c, { id: d.id, version: 1, explicit: true, digest: d.digest }),
  );
  await run(t.a, (c) => dispatch(c, proof));
  const { product, quantity, unit, currency } = d.visible.fields;
  const quote = {
    line: product,
    quantity,
    unit,
    currency,
    unitPrice: 26000,
    earliest: "2026-12-20",
    latest: "2026-12-21",
    terms: {
      schema: 1,
      remainderIncluded: true,
      delivered: true,
      end: "2099-01-01T00:00:00Z",
      extras: [{ key: "freight", amount: null, disposition: "EXTRA" }],
    },
  };
  const reply = (
    version: number,
    q: unknown = quote,
    operation = "submit",
    request = crypto.randomUUID(),
  ) =>
    run(t.s, (c) =>
      respond(c, { id: d.id, version, operation, request, data: { answers: [], quote: q } }),
    );
  return { ...t, d, quote, reply, id: d.id };
}
it("retains structured supplier drafts and submitted corrections without replacing source", async () => {
  const { a, s, id, quote, reply, cleanup } = await delivered();
  try {
    await reply(3, quote, "save");
    expect((await run(s, (c) => view(c, { id, side: "supplier" }))).draft).toMatchObject({ quote });
    expect((await run(a, (c) => view(c, { id, side: "buyer" }))).draft).toBeNull();
    await reply(4);
    await reply(5, { ...quote, unitPrice: 27000 });
    await expect(reply(5)).rejects.toThrow();
    expect(
      (
        await run(a, (c) =>
          c.db.query(
            "select payload->'quote'->'unitPrice' price from inquiry_response where inquiry=$1 order by number",
            [id],
          ),
        )
      ).rows.map((x) => x.price),
    ).toEqual([26000, 27000]);
  } finally {
    await cleanup();
  }
});
import { project } from "../../src/server/pricing/project";
it("authorizes before projecting and refreshes submission fingerprints", async () => {
  const { a, s, id, x, quote, reply, cleanup } = await delivered();
  const q = { brief: x.id, ids: [id] };
  try {
    await expect(run(a, (c) => project(c, q))).rejects.toThrow();
    await reply(3);
    const read = () => run(a, (c) => project(c, q));
    const first = (await read()).entries[0];
    expect(first.input.terms.extras[0].amount).toBeNull();
    await expect(run(s, (c) => project(c, q))).rejects.toThrow();
    await reply(4, { ...quote, unitPrice: 27500 });
    expect((await read()).entries[0].source.digest).not.toBe(first.source.digest);
  } finally {
    await cleanup();
  }
  expect((await run(a, (c) => project(c, { brief: x.id }))).entries).toEqual([]);
});
import { commercial } from "../../src/server/pricing/draft";
it("drafts only scoped commercial questions, without any new delivery or private threshold", async () => {
  const { a, s, id, x, reply, cleanup } = await delivered();
  try {
    await reply(3);
    const row = (await run(a, (c) => project(c, { brief: x.id }))).entries[0];
    const cmd = { brief: x.id, id, version: 4, digest: row.source.digest };
    await expect(run(s, (c) => commercial(c, cmd))).rejects.toThrow();
    await run(a, (c) => commercial(c, cmd));
    const buyer = await run(a, (c) => view(c, { id, side: "buyer" }));
    expect(buyer.state).toBe("DRAFT");
    expect(buyer.visible.questions.map((q) => q.prompt)).toContain(
      "What is the total freight charge to deliver all 150 boxes to Ahmedabad?",
    );
    expect(JSON.stringify(buyer.visible)).not.toMatch(/4500000|600000|4350000/);
    expect((await run(s, (c) => view(c, { id, side: "supplier" }))).visible.revision).toBe(1);
    expect(
      (await run(a, (c) => c.db.query("select id from inquiry_delivery where inquiry=$1", [id])))
        .rowCount,
    ).toBe(1);
  } finally {
    await cleanup();
  }
});
import { reevaluate } from "../../src/server/pricing/reevaluate";
it("rechecks current evidence once per result and preserves original confirmation", async () => {
  const { a, x, id, quote, reply, cleanup } = await delivered();
  try {
    await reply(3, { ...quote, terms: { ...quote.terms, extras: [] } });
    const read = async () => (await run(a, (c) => project(c, { brief: x.id }))).entries[0];
    const old = await read();
    const apply = (r: typeof old) =>
      run(a, (c) => reevaluate(c, { id, brief: x.id, version: r.lockVersion, digest: r.source.digest }));
    const [one, two] = await Promise.all([apply(old), apply(old)]);
    expect(one).toEqual(two);
    expect(one.changed).toContainEqual({ id: "budget", verdict: "PASS" });
    await reply(4, { ...quote, unitPrice: 31000 });
    await expect(apply(old)).rejects.toThrow();
    const current = await read();
    expect(current.source.scope).toBe(old.source.scope);
    expect((await apply(current)).after).toBe("CONFLICT");
    expect(
      (
        await run(a, (c) =>
          c.db.query("select id from inquiry_event where inquiry=$1 and kind='OFFER_RECHECK'", [id]),
        )
      ).rowCount,
    ).toBe(2);
  } finally {
    await cleanup();
  }
});
import { report } from "../../src/server/pricing/report";
it("reports actual freight gaps and refreshes expiry under an injected clock", async () => {
  const { a, x, reply, cleanup } = await delivered();
  try {
    const read = (now?: string) =>
      run(a, (c) => report(c, { brief: x.id }, () => (now ? new Date(now) : new Date())));
    expect((await read()).rows).toHaveLength(0);
    await reply(3);
    expect((await read()).rows[0].d).toMatchObject({ lower: 3900000, upper: null, state: "OPEN" });
    expect((await read("2099-01-01T00:00:00Z")).rows[0].d.state).toBe("INACTIVE");
  } finally {
    await cleanup();
  }
});
it("exports a fresh revision comparison without exposing raw buyer or seller records", async () => {
  const { a, x, quote, reply, cleanup } = await delivered();
  try {
    await reply(3, { ...quote, terms: { ...quote.terms, extras: [] } });
    await reply(4, { ...quote, unitPrice: 26001, terms: { ...quote.terms, extras: [] } });
    const { exportOffers } = await import("../../src/server/pricing/report");
    const r = await run(a, (c) => exportOffers(c, { brief: x.id }));
    expect(r.rows[0].change).toMatchObject({ changed: ["base"], difference: 150, percent: "0.00%" });
    expect(JSON.stringify(r)).not.toMatch(/"payload"|"draft"|"email"|"actor"|"uid"/);
  } finally {
    await cleanup();
  }
});
import { fixture } from "./helpers";
import { exportOffers } from "../../src/server/pricing/report";
import { lock } from "../../src/server/scout/core";
import { withdraw } from "../../src/server/scout/evaluate";
import { notices } from "../../src/server/scout/notices";
import { studio } from "./portal";
it("withholds buyer exports from foreign buyers, the seller and unrelated suppliers and serializes withdrawal", async () => {
  const { a, s, id, x, reply, cleanup } = await delivered();
  const other = await fixture(),
    foreign = await studio(),
    query = { brief: x.id, ids: [id] };
  try {
    await reply(3);
    for (const actor of [other, s, foreign]) {
      await expect(run(actor, (c) => report(c, query))).rejects.toThrow();
      await expect(run(actor, (c) => exportOffers(c, query))).rejects.toThrow();
    }
    const record = await run(a, (c) => exportOffers(c, query));
    expect(JSON.stringify(record)).not.toMatch(/"actor"|"org"|"request"|"email"/);
    expect(JSON.stringify(await run(s, (c) => notices(c)))).not.toMatch(/4500000|3900000|600000/);
    const locked = Promise.withResolvers<void>(),
      release = Promise.withResolvers<void>();
    const write = run(s, async (c) => {
      await lock(c, id, "supplier", 4);
      locked.resolve();
      await release.promise;
      await withdraw(c, { id, version: 4 });
    });
    const read = async () => {
      try {
        await Promise.race([locked.promise, write]);
        return await run(a, (c) => exportOffers(c, query));
      } finally {
        release.resolve();
      }
    };
    const results = await Promise.allSettled([write, read()]);
    expect(results[1]).toMatchObject({ status: "rejected", reason: { status: 409 } });
    if (results[0].status === "rejected")
      throw Error(
        "Withdrawal failed " + (results[0].reason.code ?? results[0].reason.status ?? "unknown"),
      );
    expect(results[0].status).toBe("fulfilled");
    await expect(run(a, (c) => exportOffers(c, query))).rejects.toThrow();
    expect((await run(a, (c) => report(c, { brief: x.id }))).rows).toEqual([]);
  } finally {
    await cleanup();
  }
});
it("drops unpublished offers from counts and rechecks the session before export", async () => {
  const { a, id, x, reply, cleanup } = await delivered();
  await reply(3);
  const query = { brief: x.id, ids: [id] };
  expect((await run(a, (c) => exportOffers(c, query))).rows).toHaveLength(1);
  await cleanup();
  expect((await run(a, (c) => exportOffers(c, { brief: x.id }))).rows).toEqual([]);
  await expect(run(a, (c) => exportOffers(c, query))).rejects.toThrow();
  await run(a, (c) => c.db.query('delete from session where id=$1 and "userId"=$2', [a.sid, a.uid]));
  await expect(run(a, (c) => exportOffers(c, { brief: x.id }))).rejects.toThrow();
});
import { workspace } from "../../src/server/services/access";
import { switchTo, team } from "../../src/server/services/teams";
it("keeps a dual-role buyer scoped to the active workspace and checks revoked membership afresh", async () => {
  const { a, s, x, id, reply, cleanup } = await delivered();
  try {
    await reply(3);
    const home = await run(a, async (c) => c.org),
      seller = await run(s, async (c) => c.org);
    const query = { brief: x.id, ids: [id] };
    await run(s, (c) =>
      c.db.query("insert into membership(org,uid,role) values ($1,$2,'ADMIN')", [seller, a.uid]),
    );
    await run(a, (c) => switchTo(c, seller));
    await expect(workspace(a, home, (c) => exportOffers(c, query))).rejects.toThrow();
    await expect(run(a, (c) => report(c, query))).rejects.toThrow();
    const own = await run(a, (c) => view(c, { id, side: "supplier" }));
    expect(JSON.stringify(own)).not.toMatch(/4500000|600000|headroom|OFFER_RECHECK/);
    await run(s, (c) => team(c, { type: "remove", id: a.uid }));
    await expect(workspace(a, seller, (c) => view(c, { id, side: "supplier" }))).rejects.toThrow();
    expect((await workspace(a, home, (c) => exportOffers(c, query))).rows).toHaveLength(1);
  } finally {
    await cleanup();
  }
});
import { matching } from "../../src/server/matching/service";
import { settings } from "../../src/server/scout/preferences";
it("compares three real deliveries, applies a correction, and hides participation changes", async () => {
  const people = [await setup(), await setup(), await setup()];
  const { a, x } = people[0];
  const read = () => run(a, (c) => report(c, { brief: x.id }));
  try {
    const spec = { id: x.id, revision: 2, version: 3, limit: 50 };
    const { state, run: batch } = await run(a, (c) => matching(c, { ...spec, action: "start" }));
    const ids: string[] = [];
    for (const [index, { s, x: other }] of people.entries()) {
      const d = await run(a, (c) =>
        create(c, {
          target: { ...spec, ref: other.ref, state, run: batch },
          settings: { city: true, specs: true, deadline: true },
        }),
      );
      const { id, digest, version } = d;
      ids.push(id);
      const proof = await run(a, (c) => approve(c, { id, digest, version, explicit: true }));
      await run(a, (c) => dispatch(c, proof));
      const { product, quantity, currency, unit } = d.visible.fields;
      const day = (n: number) => new Date(Date.now() + 86400000 * n).toISOString();
      const extras =
        index === 0
          ? [
              ["setup", 180000],
              ["names", 1500],
              ["freight", 160000],
              ["tax", 300000],
            ]
          : index === 1
            ? []
            : [["freight", null]];
      const quote = {
        line: product,
        quantity,
        currency,
        unit,
        unitPrice: [24500, 29000, 26000][index],
        earliest: day(2).slice(0, 10),
        latest: day(4).slice(0, 10),
        terms: {
          schema: 1,
          end: day(5),
          delivered: true,
          remainderIncluded: true,
          extras: extras.map(([key, amount]) => ({
            key,
            amount,
            basis: key === "names" ? "PIECE" : "ORDER",
            disposition: "EXTRA",
          })),
        },
      };
      const answers = d.visible.questions
        .filter((q) => ["product", "capacity", "region", "quantity"].includes(q.id))
        .map((q) => ({
          id: q.id,
          state: "CONFIRMED_BY_SUPPLIER",
          value: q.id === "capacity" ? "180" : "yes",
        }));
      const submit = () =>
        run(s, (c) =>
          respond(c, {
            id,
            version: 3,
            operation: "submit",
            request: crypto.randomUUID(),
            data: { quote, answers },
          }),
        );
      await submit();
    }
    const result = await read();
    expect(result.rows.map((r) => [r.d.lower, r.d.budget, r.rank]).sort()).toEqual([
      [3900000, "UNKNOWN", -1],
      [4350000, "PASS", 0],
      [4540000, "FAIL", -1],
    ]);
    const open = result.rows.find((r) => r.source.inquiry === ids[2])!;
    expect(open.headroom).toMatchObject({ ceiling: 599999, tie: 450000, beat: 449999 });
    const seller = people[2].s;
    const { current } = await run(seller, (c) => view(c, { id: ids[2], side: "supplier" }));
    expect(JSON.stringify(current)).not.toMatch(/4350000|599999|4500000/);
    const data = current!.payload;
    data.quote!.terms!.extras[0].amount = 449999;
    await run(seller, (c) =>
      respond(c, { id: ids[2], version: 4, operation: "submit", request: crypto.randomUUID(), data }),
    );
    expect((await read()).rows[0].d.lower).toBe(4349999);
    await run(seller, (c) => settings(c, { version: 1, settings: { enabled: false } }));
    const visible = await read();
    expect(visible.rows).toHaveLength(2);
    expect(visible.rows[0].rank).toBe(0);
    expect(visible.rows[0].d.lower).toBe(4350000);
    await expect(run(a, (c) => exportOffers(c, { brief: x.id, ids: [ids[2]] }))).rejects.toThrow();
  } finally {
    for (const p of people) await p.cleanup();
  }
});
