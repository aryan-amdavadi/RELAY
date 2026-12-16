import { insert, projection } from "./matching-fixtures";
import { matching } from "../src/server/matching/service";
import { write } from "../src/server/services/requirements";
import { publicRef } from "../src/server/matching/sources";
import type { Context } from "../src/server/services/access";
export async function network(c: Context) {
  const { db } = c;
  for (const name of [
    "inquiry",
    "inquiry_revision",
    "inquiry_approval",
    "inquiry_delivery",
    "inquiry_response",
    "inquiry_event",
    "scout_settings",
    "scout_notice",
  ])
    await db.query(
      "create temp table " + name + " (like public." + name + " including all) on commit drop",
    );
  const actor = async (t: Context) => {
    await db.query('insert into "user"(id,name,email) values($1,$2,$3)', [
      t.uid,
      t.name,
      t.uid + "@example.test",
    ]);
    await db.query("insert into organization(id,name) values($1,$2)", [t.org, t.name]);
    await db.query("insert into membership(org,uid,role) values($1,$2,'OWNER')", [t.org, t.uid]);
  };
  await actor(c);
  const text =
    "150 premium gift boxes, rigid cardboard, 10 x 12 cm, individual printing, delivered to Ahmedabad within 12 days, total budget up to ₹45000, artwork ready";
  const id = await write(c, { type: "create", text, private: true, request: crypto.randomUUID() });
  await write(c, { type: "save", id, version: 1, text });
  await write(c, { type: "confirm", id, version: 2 });
  const suppliers: Context[] = [];
  for (const label of ["A", "B", "C", "D"]) {
    const s = {
      ...c,
      uid: crypto.randomUUID(),
      org: crypto.randomUUID(),
      name: "Synthetic " + label,
      personal: false,
    };
    await actor(s);
    suppliers.push(s);
    const v = projection(s.name, "gift boxes", "Box printing", label === "D" ? "100" : "250");
    Object.assign(v.claims[0], {
      observed: new Date(Date.now() - 1000).toISOString(),
      materials: ["cardboard"],
      personalization: label === "C" ? "UNKNOWN" : "SUPPORTED",
      execution: "IN_HOUSE",
    });
    await insert(db, s.org, v);
    await db.query("insert into scout_settings(org,version,settings) values($1,1,$2)", [
      s.org,
      { enabled: true },
    ]);
  }
  const x = { id, revision: 2, version: 3, limit: 50 as const };
  const m = await matching(c, { ...x, action: "start" });
  return suppliers.map((s) => ({
    s,
    target: { ...x, run: m.run, state: m.state, ref: publicRef(s.org) },
    row: m.rows.find((r) => r.ref === publicRef(s.org))!,
  }));
}
