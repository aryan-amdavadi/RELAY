import { pool, close } from "../src/server/db";
import { profile, onboarding } from "../src/server/services/portal";
import { steps } from "../tests/integration/portal";
import { claims, saveClaim } from "../src/server/services/claims";
import { generate } from "../src/server/services/passport";
import { searchQuery, discover } from "../src/server/services/discovery";
import { graph } from "../src/server/services/graph";
import { remaining } from "../src/domain/capacity/planning";
import { addPlan, planning } from "../src/server/services/planning";
import type { Context } from "../src/server/services/access";
async function time(fn: () => unknown, batch = 1) {
  const values: number[] = [];
  for (let i = -4; i < 40; i++) {
    const start = performance.now();
    for (let j = 0; j < batch; j++) await fn();
    if (i >= 0) values.push((performance.now() - start) / batch);
  }
  values.sort((a, b) => a - b);
  return [(values[19] + values[20]) / 2, values[37]].map((v) => v.toFixed(5)).join(" / ");
}
async function measure() {
  if (process.env.RELAY_TARGET !== "test") throw Error();
  const db = await pool().connect();
  try {
    if ((await db.query("select current_database() as n")).rows[0].n !== "relay_test") throw Error();
    await db.query("begin");
    const uid = crypto.randomUUID(),
      org = crypto.randomUUID(),
      name = "Synthetic benchmark",
      email = uid + "@example.test",
      tag = "Bench " + uid;
    await db.query('insert into "user"(id,name,email) values($1,$2,$3)', [uid, name, email]);
    await db.query("insert into organization(id,name) values($1,$2)", [org, name]);
    await db.query("insert into membership(org,uid,role) values($1,$2,'OWNER')", [org, uid]);
    const c: Context = {
      db,
      uid,
      org,
      sid: "bench",
      name,
      email,
      personal: false,
      verified: true,
      role: "OWNER",
    };
    for (const [step, data] of steps.entries()) await onboarding(c, step, { action: "step", step, data });
    await onboarding(c, 8, { action: "activate" });
    let first = "";
    for (let i = 0; i < 8; i++) {
      const id = await saveClaim(c, 9 + i, {
        data: {
          name: "Box " + i,
          materials: "Paper, Board",
          products: "Gift boxes",
          min: "100",
          max: "900",
          unit: "boxes",
          support: "SUPPORTED",
          status: "ACTIVE",
          visibility: "MARKETPLACE_VISIBLE",
        },
      });
      first ||= id;
    }
    const day = "2026-12-16";
    await addPlan(c, 17, {
      capability: first,
      quantity: 500,
      unit: "boxes",
      period: "working day",
      kind: "Effective",
      from: day,
      to: day,
    });
    const p = (await profile(c))!,
      g = await graph(c, p),
      entries = (await planning(c, p)).entries;
    const view = (await generate(c, p, ["regions"])).publicView;
    const query = { material: "Paper", quantity: 150, unit: "boxes", name: tag };
    let start = 1;
    for (const n of [10, 100, 1000]) {
      await db.query(
        `with os as (insert into organization(name) select $1::text||i from generate_series($2::int,$3::int) i returning id,name),
s as (insert into supplier(org,name,category,areas,managed,lifecycle,"optIn",private,published)
select id,name,'Boxes','{}',true,'PUBLISHED',true,false,1 from os returning org,id,name)
insert into passport(org,profile,version,snapshot,"publicView") select org,id,1,'{}',jsonb_set($4::jsonb,'{name}',to_jsonb(name)) from s`,
        [tag, start, n, view],
      );
      await db.query("analyze supplier; analyze passport");
      start = n + 1;
      if ((await discover(c, query)).results.length !== 10) throw Error();
      const results = {
        n,
        profile: await time(() => profile(c)),
        claims: await time(() => claims(c, p)),
        search: await time(() => discover(c, query)),
        graph: await time(() => graph(c, p)),
        walk: await time(() => g.walk(p.id), 500),
        capacity: await time(() => remaining(entries, first, 1, day), 500),
        passport: await time(() => generate(c, p, ["regions"])),
      };
      console.log(JSON.stringify(results));
      if (n === 1000) {
        const { text, values } = searchQuery(query);
        const plan = await db.query("explain (analyze,buffers,format json) " + text, values);
        function inspect(node: Record<string, unknown>) {
          console.log(
            node["Node Type"],
            node["Index Name"] ?? node["Relation Name"] ?? "",
            node["Actual Rows"],
          );
          for (const child of (node.Plans ?? []) as Record<string, unknown>[]) inspect(child);
        }
        inspect(plan.rows[0]["QUERY PLAN"][0].Plan);
      }
    }
  } finally {
    await db.query("rollback");
    db.release();
  }
}
measure()
  .catch(() => {
    console.error("Benchmark failed");
    process.exitCode = 1;
  })
  .finally(close);
