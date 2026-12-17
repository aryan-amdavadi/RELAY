import assert from "node:assert/strict";
import { cpus, totalmem } from "node:os";
import { isolated } from "./matching-fixtures";
import { network } from "./scout-network";
import { create } from "../src/server/scout/threads";
import { approve } from "../src/server/scout/approval";
import { dispatch } from "../src/server/scout/dispatch";
import { respond } from "../src/server/scout/responses";
import { inbox } from "../src/server/scout/inbox";
import { selectSQL, project } from "../src/server/pricing/project";
import { report } from "../src/server/pricing/report";
import { calculate } from "../src/domain/pricing/calculate";
process.exitCode = 1;
void isolated(async (c) => {
  const people = (await network(c)).slice(0, 3),
    brief = people[0].target.id,
    ids: string[] = [];
  const db = c.db;
  const system = {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    cpu: cpus()[0]?.model,
    cores: cpus().length,
    ram: Math.round(totalmem() / 2 ** 30),
    pg: (await db.query("show server_version")).rows[0].server_version,
  };
  for (const [i, { s, target }] of people.entries()) {
    const d = await create(c, { target, settings: { city: true, deadline: true, specs: true } });
    const { id, version, digest } = d;
    ids.push(id);
    await dispatch(c, await approve(c, { id, version, digest, explicit: true }));
    const { product, unit, currency, quantity } = d.visible.fields;
    const extras =
      i === 0
        ? [
            ["setup", 180000],
            ["names", 1500],
            ["freight", 160000],
            ["tax", 300000],
          ]
        : i === 1
          ? []
          : [["freight", null]];
    const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString();
    await respond(s, {
      id,
      version: 3,
      operation: "submit",
      request: crypto.randomUUID(),
      data: {
        answers: [],
        quote: {
          line: product,
          quantity,
          unit,
          currency,
          unitPrice: [24500, 29000, 26000][i],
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
        },
      },
    });
  }
  const { entries } = await project(c, { brief, ids });
  assert.equal(entries.length, 3);
  assert.deepEqual(entries.map((r) => calculate(r.input).lower).sort(), [3900000, 4350000, 4540000]);
  await db.query(
    "create temp table requirement on commit drop as select * from public.requirement where org=$1 and id=$2",
    [c.org, brief],
  );
  await db.query("create unique index on requirement(org,id)");
  let calls = 0,
    last = 3,
    capture = false;
  const plans: Record<string, string[]> = {};
  let sql = "",
    args: unknown[] = [];
  c.db = new Proxy(db, {
    get(t, k) {
      if (k === "query")
        return (...a: unknown[]) => {
          calls++;
          if (capture) {
            sql = String(a[0]);
            args = a[1] as unknown[];
          }
          return Reflect.apply(t.query, t, a);
        };
      return Reflect.get(t, k);
    },
  });
  async function explain(key: string, text: string, values: unknown[]) {
    const { rows } = await db.query("explain (analyze,format json) " + text, values);
    type Node = { Plans?: Node[]; "Node Type": string; "Relation Name"?: string; "Actual Rows": number };
    const walk = (n: Node): string[] => [
      n["Node Type"] + (n["Relation Name"] ? " " + n["Relation Name"] : "") + ":" + n["Actual Rows"],
      ...(n.Plans ?? []).flatMap(walk),
    ];
    plans[key] = walk(rows[0]["QUERY PLAN"][0].Plan);
  }
  for (const size of [100, 1000, 10000]) {
    await db.query(
      `insert into requirement(org,id,creator,private) select $1,'fixture'||i,$2,true from generate_series($3::int,$4::int) i`,
      [c.org, c.uid, last + 1, size],
    );
    await db.query(
      `insert into inquiry(org,brief,number,recipient,profile,publication,campaign,target,state,sent,updated,active,response)
 select $1,'fixture'||i,2,$2,$2,1,'synthetic','{}','RESPONSE_RECEIVED',1,now()-i*interval '1 minute',true,1 from generate_series($3::int,$4::int)i`,
      [c.org, people[0].s.org, last + 1, size],
    );
    await db.query(
      `insert into inquiry_revision(inquiry,revision,dna,digest,disclosure) select id,1,'{"visible":{"recipient":"Synthetic","fields":{"product":"gift boxes"}}}','fixture','fixture' from inquiry on conflict do nothing`,
    );
    await db.query(
      `insert into inquiry_response(inquiry,revision,number,payload,request) select i.id,1,1,r.payload,gen_random_uuid()::text from inquiry i join inquiry_response r on r.inquiry=$1 where i.brief like 'fixture%' on conflict do nothing`,
      [ids[0]],
    );
    for (const name of [
      "requirement",
      "inquiry",
      "inquiry_revision",
      "inquiry_response",
      "inquiry_event",
      "inquiry_delivery",
      "passport",
      "supplier",
    ])
      await db.query("analyze pg_temp." + name);
    assert.equal((await db.query("select count(*)::int n from inquiry_response")).rows[0].n, size);
    last = size;
    const samples: Record<string, number[]> = {},
      queries: Record<string, number> = {};
    const params = [c.org, c.uid, brief, 2, ids, 51, null];
    for (let round = -3; round < 20; round++) {
      async function measure<T>(name: string, fn: () => T) {
        calls = 0;
        const start = performance.now(),
          value = await fn(),
          duration = performance.now() - start;
        if (round >= 0) {
          (samples[name] ??= []).push(duration);
          queries[name] = Math.max(queries[name] ?? 0, calls);
        }
        return value;
      }
      await measure("calculateBatch", () => {
        for (let j = 0; j < size; j++) calculate(entries[j % 3].input);
      });
      assert.equal((await measure("hydrate3", () => c.db.query(selectSQL, params))).rowCount, 3);
      assert.equal((await measure("compare3", () => report(c, { brief, ids }))).rows.length, 3);
      assert.equal((await measure("compareScope", () => report(c, { brief }))).rows.length, 3);
      for (const key of ["broad", "selective", "exact"]) {
        const search = key === "broad" ? "" : ids[0];
        capture = true;
        assert.equal(
          (await measure(key, () => inbox(c, { side: "buyer", search, exact: key === "exact" }))).rows
            .length,
          search ? 1 : 10,
        );
        capture = false;
        if (round === 19) await explain(key, sql, args);
      }
    }
    await explain("offers", selectSQL, params);
    console.log(
      JSON.stringify({
        size,
        system,
        results: Object.fromEntries(
          Object.entries(samples).map(([k, v]) => {
            v.sort((a, b) => a - b);
            return [k, [+((v[9] + v[10]) / 2).toFixed(3), +v[18].toFixed(3), queries[k]]];
          }),
        ),
        plans,
      }),
    );
  }
}).then(() => {
  process.exitCode = 0;
});
