import assert from "node:assert/strict";
import { isolated, projection, instant } from "./matching-fixtures";
import { request } from "../src/domain/matching/contracts";
import { confirmed, hydrate } from "../src/server/matching/sources";
import { demand, candidate } from "../src/server/matching/map";
import { sorted, retrieve, searchSQL } from "../src/server/matching/pool";
import { record, metadata } from "../src/server/matching/records";
import { write } from "../src/server/services/requirements";
import { matching } from "../src/server/matching/service";
function summary(samples: number[]) {
  const warm = samples.slice(3).sort((a, b) => a - b);
  return [samples[0], (warm[9] + warm[10]) / 2, warm[18]].map((n) => Number(n.toFixed(3)));
}
function plans(p: Record<string, unknown>): string[] {
  return [
    String(p["Node Type"]) + " " + (p["Index Name"] ?? p["Relation Name"] ?? ""),
    ...((p.Plans ?? []) as Record<string, unknown>[]).flatMap(plans),
  ];
}
process.exitCode = 1;
void isolated(async (c) => {
  const { db, uid, org } = c;
  await db.query('insert into "user"(id,name,email) values($1,$2,$3)', [
    uid,
    c.name,
    uid + "@example.test",
  ]);
  await db.query("insert into organization(id,name) values($1,$2)", [org, c.name]);
  await db.query("insert into membership(org,uid,role) values($1,$2,'OWNER')", [org, uid]);
  const text = "150 boxes in Ahmedabad under ₹45000 within 12 days";
  const id = await write(c, { type: "create", text, private: true, request: crypto.randomUUID() });
  await write(c, { type: "save", id, version: 1, text });
  await write(c, { type: "confirm", id, version: 2 });
  const x = request.parse({ action: "start", id, revision: 2, version: 3 });
  const b = demand((await confirmed(c, x.id, 2, 3, true)).intent);
  let calls = 0;
  const context = {
    ...c,
    db: new Proxy(db, {
      get(target, prop) {
        if (prop === "query")
          return (...args: unknown[]) => {
            calls++;
            return Reflect.apply(target.query, target, args);
          };
        return Reflect.get(target, prop);
      },
    }),
  };
  console.log(
    process.version,
    process.platform,
    process.arch,
    (await db.query("show server_version")).rows[0].server_version,
  );
  let start = 1;
  for (const n of [100, 1000, 10000]) {
    const view = projection("Fictional", "boxes", "Digital printing", "200");
    await db.query(
      `with added as (
 insert into supplier(id,org,name,category,areas,managed,lifecycle,"optIn",private,published)
 select i::text,i::text,'Fictional '||i,'Synthetic','{}',true,'PUBLISHED',true,false,1 from generate_series($1::int,$2::int) i returning id,name)
 insert into passport(id,org,profile,version,snapshot,"publicView")
 select id,id,id,1,'{}',jsonb_set(jsonb_set(jsonb_set($3::jsonb,'{name}',to_jsonb(name)),'{claims,0,name}',to_jsonb(case when id=$2::int::text then 'syntheticmarker' else 'Digital printing' end::text)),'{claims,0,max}',to_jsonb(case when id::int%10=0 then 100 else 200 end)) from added`,
      [start, n, view],
    );
    await db.query(
      `update passport set "publicView"=jsonb_set("publicView",'{claims,0,name}',to_jsonb('Digital printing'::text)) where id=$1`,
      [String(start - 1)],
    );
    start = n + 1;
    await db.query("analyze supplier; analyze passport");
    for (const term of ["syntheticmarker", "Digital printing"]) {
      const samples: number[][] = [];
      for (let j = 0; j < 23; j++) {
        calls = 0;
        const t = performance.now();
        const { ids, truncated } = await retrieve(context, term, 50);
        const a = performance.now();
        const rows = await hydrate(context, ids, instant);
        const h = performance.now();
        const results = rows.map((p) => candidate(p, b, instant));
        const e = performance.now();
        const ordered = sorted(results);
        const s = performance.now();
        await record(context, x, metadata(ordered, instant, truncated, x));
        const end = performance.now();
        assert.equal(calls, 3);
        assert.equal(ordered.length, 50);
        if (term === "syntheticmarker") assert.equal(ids[0], String(n));
        samples.push([a - t, h - a, e - h, s - e, end - s, end - t]);
      }
      const q = searchSQL(term, 50);
      const plan = await db.query("explain (analyze,buffers,format json) " + q.text, q.values);
      console.log(
        JSON.stringify({
          n,
          term,
          queries: calls,
          metrics: samples[0].map((_, i) => summary(samples.map((r) => r[i]))),
          nodes: [...new Set(plans(plan.rows[0]["QUERY PLAN"][0].Plan))],
        }),
      );
    }
    const times: number[] = [];
    for (let i = 0; i < 23; i++) {
      calls = 0;
      const t = performance.now();
      const result = await matching(context, x, () => new Date(instant.asOf));
      times.push(performance.now() - t);
      assert.equal(result.examined, 50);
      assert.equal(calls, 9);
    }
    console.log(JSON.stringify({ n, term: b.product, service: summary(times), queries: calls }));
  }
}).then(() => {
  process.exitCode = 0;
});
