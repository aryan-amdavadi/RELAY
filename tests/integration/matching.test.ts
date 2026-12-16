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
async function brief() {
  const a = await fixture(),
    text = "150 boxes in Ahmedabad under ₹45000 within 12 days";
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
