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
