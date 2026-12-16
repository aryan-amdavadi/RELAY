import { pool, close } from "../src/server/db";
import { synthetic, now } from "../src/demo/intelligence-fixtures";
import { buyerDraft } from "../src/domain/intelligence/buyer";
import { concepts } from "../src/domain/intelligence/concepts";
import { reconcile } from "../src/domain/intelligence/reconcile";
import { locks } from "../src/domain/intelligence/guardian";
import { intentDNA } from "../src/server/intelligence/dna";
import { Cache } from "../src/server/intelligence/cache";
import { cost } from "../src/server/intelligence/cost";
import { reserve } from "../src/server/intelligence/usage";
import { configure } from "../src/server/intelligence/policy";
import { retrievalQuery } from "../src/server/intelligence/retrieval";
import type { Context } from "../src/server/services/access";
async function time(fn: () => unknown, batch = 1) {
  const times: number[] = [];
  for (let i = -3; i < 20; i++) {
    const start = performance.now();
    for (let j = 0; j < batch; j++) await fn();
    if (i >= 0) times.push((performance.now() - start) / batch);
  }
  times.sort((a, b) => a - b);
  return [(times[9] + times[10]) / 2, times[18]].map((x) => x.toFixed(6)).join(" / ");
}
async function benchmark() {
  if (process.env.RELAY_TARGET !== "test") throw Error("Synthetic database required");
  const db = await pool().connect();
  try {
    if ((await db.query("select current_database() n")).rows[0].n !== "relay_test") throw Error();
    await db.query("begin");
    const uid = crypto.randomUUID(),
      org = crypto.randomUUID(),
      name = "Synthetic",
      email = uid + "@example.test";
    await db.query('insert into "user"(id,name,email) values($1,$2,$3)', [uid, name, email]);
    await db.query("insert into organization(id,name) values ($1,$2)", [org, name]);
    await db.query("insert into membership(org,uid,role) values($1,$2,'OWNER')", [org, uid]);
    const c: Context = {
      uid,
      org,
      db,
      name,
      email,
      personal: false,
      role: "OWNER",
      verified: true,
      sid: "bench",
    };
    const prices = {
      model: "synthetic",
      inputCap: 5000,
      outputCap: 500,
      pricing: "fixture",
      timeout: 1000,
      inputRate: 1,
      outputRate: 2,
      daily: 99999999999,
      monthly: 99999999999,
      user: 99999999,
      request: 999999,
    };
    await configure(c, {
      action: "policy",
      version: 0,
      settings: {
        tasks: ["COMPILE_INTENT"],
        complexOnly: false,
        request: 100000,
        daily: 9999999,
        monthly: 9999999,
        userDaily: 9999999,
      },
    });
    await configure(c, { action: "consent", version: 0, permitted: true });
    const generate = () => buyerDraft({ id: "fixture", text: synthetic, now }),
      d = generate();
    const facts = locks(d.intent);
    const cache = new Cache();
    cache.put(uid, []);
    console.log(
      JSON.stringify({
        node: process.version,
        os: process.platform,
        arch: process.arch,
        postgres: (await db.query("show server_version")).rows[0].server_version,
        compile: await time(generate, 20),
        concepts: await time(() => concepts(synthetic), 100),
        reconcile: await time(
          () =>
            reconcile({ ...d, id: "fixture" }, facts, [
              { field: "quantity", value: "150", quote: "150", start: 0, end: 3 },
            ]),
          500,
        ),
        dna: await time(() => intentDNA(d.intent), 50),
        cache: await time(() => cache.get(uid), 5000),
        cost: await time(() => cost(prices), 5000),
        reserve: await time(async () => {
          if (!(await reserve(c, prices, "COMPILE_INTENT", "Synthetic"))) throw Error();
        }),
      }),
    );
    const tag = "test" + uid.replaceAll("-", "");
    let start = 1;
    for (const n of [100, 1000, 10000]) {
      await db.query(
        `with os as (insert into organization(name) select $1::text||i from generate_series($2::int,$3::int) i returning id,name),
 s as (insert into supplier(org,name,category,areas,managed,lifecycle,"optIn",private,published)
 select id,name,'Boxes','{}',true,'PUBLISHED',true,false,1 from os returning org,id,name)
 insert into passport(org,profile,version,snapshot,"publicView")
 select org,id,1,'{}',jsonb_build_object('name',name,'claims',jsonb_build_array(jsonb_build_object('name',name,'support','SUPPORTED','process','Digital printing','materials',array['Paper'],'products',array['Boxes'],'customization',array['Print'],'category','Printing'))) from s`,
        [tag, start, n],
      );
      await db.query("analyze supplier;analyze passport");
      start = n + 1;
      const query = retrievalQuery(tag + 1);
      if ((await db.query(query)).rowCount !== 1) throw Error("Unexpected result count");
      console.log(n, await time(() => db.query(query)));
      const broad = retrievalQuery("Digital printing");
      if ((await db.query(broad)).rowCount !== 25) throw Error("Unexpected bound");
      console.log("broad", n, await time(() => db.query(broad)));
      if (n === 10000) {
        const plan = await db.query("explain (analyze,buffers,format json) " + query.text, query.values);
        function show(p: Record<string, unknown>) {
          console.log(
            p["Node Type"],
            p["Relation Name"] ?? p["Index Name"] ?? "",
            p["Actual Rows"],
            p["Actual Loops"],
          );
          for (const q of (p.Plans ?? []) as Record<string, unknown>[]) show(q);
        }
        show(plan.rows[0]["QUERY PLAN"][0].Plan);
      }
    }
  } finally {
    await db.query("rollback");
    db.release();
    await close();
  }
}
void benchmark();
