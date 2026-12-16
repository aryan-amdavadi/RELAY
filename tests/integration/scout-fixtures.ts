import { fixture, run } from "./helpers";
import { studio } from "./portal";
import { write } from "../../src/server/services/requirements";
import { saveClaim } from "../../src/server/services/claims";
import { savePassport } from "../../src/server/services/passport";
import { publication } from "../../src/server/services/publication";
export async function brief(identity?: Awaited<ReturnType<typeof fixture>>) {
  const a = identity ?? (await fixture());
  const text = "150 boxes in Ahmedabad under ₹45000 within 12 days";
  const id = await run(a, (c) =>
    write(c, { type: "create", text, private: true, request: crypto.randomUUID() }),
  );
  await run(a, (c) => write(c, { type: "save", id, version: 1, text }));
  await run(a, (c) => write(c, { type: "confirm", id, version: 2 }));
  return { a, id };
}
export async function supplier(name = "Synthetic boxes") {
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

import { matching } from "../../src/server/matching/service";
import { publicRef } from "../../src/server/matching/sources";
export async function setup(enabled = true, identity?: Awaited<ReturnType<typeof fixture>>) {
  const { s } = await supplier("Fictional " + crypto.randomUUID());
  const ref = await run(s, async (c) => {
    await c.db.query("insert into scout_settings(org,version,settings) values($1,1,$2)", [
      c.org,
      { enabled },
    ]);
    await publication(c, 11, { action: "publish", approved: true });
    return publicRef((await c.db.query("select id from supplier where org=$1", [c.org])).rows[0].id);
  });
  const { a, id } = await brief(identity);
  const x = { id, revision: 2, version: 3, limit: 50 as const };
  const result = await run(a, (c) => matching(c, { ...x, action: "start" }));
  return {
    a,
    s,
    x: { ...x, state: result.state, run: result.run, ref },
    cleanup: () => run(s, (c) => publication(c, 12, { action: "unpublish" })),
  };
}
