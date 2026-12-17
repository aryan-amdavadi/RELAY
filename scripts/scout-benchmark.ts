import assert from "node:assert/strict";
import { isolated } from "./matching-fixtures";
import { network } from "./scout-network";
import { confirmed } from "../src/server/matching/sources";
import { demand } from "../src/server/matching/map";
import { create } from "../src/server/scout/threads";
import { coverage } from "../src/domain/scout/questions";
import { approve } from "../src/server/scout/approval";
import { dispatch } from "../src/server/scout/dispatch";
import { inbox } from "../src/server/scout/inbox";
import { timeline } from "../src/server/scout/events";
import { notices } from "../src/server/scout/notices";
import { respond } from "../src/server/scout/responses";
import { evaluateReply } from "../src/server/scout/evaluate";

process.exitCode = 1;
void isolated(async (c) => {
  const [{ s, target, row }] = await network(c);
  const b = demand((await confirmed(c, target.id, 2, 3, true)).intent);
  const db = c.db;
  console.log(process.version, process.platform, process.arch,
    (await db.query("show server_version")).rows[0].server_version);
  await db.query("create temp table requirement on commit drop as select * from public.requirement where org=$1 and id=$2", [c.org, target.id]);
  await db.query("create unique index on requirement(org,id)");
  let calls = 0;
  c.db = s.db = new Proxy(db, {
    get(t, k) {
      if (k === "query") return (...args: unknown[]) => {
        calls++;
        return Reflect.apply(t.query, t, args);
      };
      return Reflect.get(t, k);
    }
  });
  let last = 0;
  for (const n of [100, 1000, 10000]) {
    // Minimal list projections only. The measured thread uses the complete service path.
    await db.query(`insert into requirement(org,id,creator,private)
      select $1,'fixture'||i,$2,true from generate_series($3::int,$4::int) i`, [c.org, c.uid, last+1, n]);
    await db.query(`insert into inquiry(id,org,brief,number,recipient,profile,publication,campaign,target,state,sent,updated)
      select gen_random_uuid()::text,$1,'fixture'||i,2,$2,$2,1,'benchmark','{}','DISPATCHED',1,
      now()-i*interval '1 minute' from generate_series($3::int,$4::int) i`, [c.org, s.org, last+1, n]);
    await db.query(`insert into inquiry_revision(inquiry,revision,dna,digest,disclosure)
      select id,1,'{"visible":{"recipient":"Synthetic","fields":{"product":"gift boxes"}}}','fixture','fixture' from inquiry on conflict do nothing`);
    await db.query(`with events as (insert into inquiry_event(inquiry,revision,kind,side,audience,body)
      select id,1,'DELIVERED','buyer','both','{}' from inquiry where not exists
      (select 1 from inquiry_event e where e.inquiry=inquiry.id) returning id)
      insert into scout_notice(event,uid,org) select id,$1,$2 from events`, [s.uid, s.org]);
    for (const table of ["requirement","inquiry","inquiry_revision","inquiry_event","scout_notice","supplier"])
      await db.query("analyze pg_temp." + table);
    last = n;
    const results: Record<string,number[]> = {}, queries: Record<string,number> = {};
    for (let i = -3; i < 20; i++) {
      await db.query("savepoint sample");
      async function measure<T>(name: string, run: () => T) {
        calls = 0;
        const start = performance.now();
        const value = await run();
        const elapsed = performance.now() - start;
        if (i >= 0) {
          (results[name] ??= []).push(elapsed);
          queries[name] = Math.max(queries[name] ?? 0, calls);
        }
        return value;
      }
      const {id, digest, version} = await measure("plan", () => create(c, {target}));
      await measure("coverage", () => coverage(b, row.checks, row.ref));
      const approval = await measure("approve", () => approve(c, {id, digest, version, explicit:true}));
      await measure("dispatch", () => dispatch(c, approval));
      for (const side of ["supplier","buyer"] as const)
        assert.equal((await measure(side, () => inbox(side === "supplier" ? s : c, {side}))).rows.length, 10);
      await db.query(`insert into inquiry_event(inquiry,revision,kind,side,audience,body)
        select $1,1,'CLARIFICATION','supplier','both','{}' from generate_series(1,42)`, [id]);
      assert.equal((await measure("history", () => timeline(c, {side:"buyer",id,page:1}))).events.length, 20);
      await measure("submit", () => respond(s, {id,version:3,operation:"submit",request:crypto.randomUUID(),
        data:{answers:[{id:"capacity",state:"CONFIRMED_BY_SUPPLIER",value:"150"}]}}));
      await measure("reevaluate", () => evaluateReply(c, {id,version:4,response:1,reviewed:true}));
      assert.equal((await measure("notices", () => notices(s))).unread, n+1);
      await db.query("rollback to savepoint sample");
      await db.query("release savepoint sample");
    }
    console.log(JSON.stringify({n,results:Object.fromEntries(Object.entries(results).map(([k,v]) => {
      v.sort((a,b) => a-b);
      return [k,[+((v[9]+v[10])/2).toFixed(3),+v[18].toFixed(3),queries[k]]];
    }))}));
  }
}).then(() => { process.exitCode = 0; });
