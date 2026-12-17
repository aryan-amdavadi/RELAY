import assert from "node:assert/strict";
import { z } from "zod";
import corpus from "../tests/fixtures/simulation-cases.json";
import { close } from "../src/server/db";
import { run, fixture } from "../tests/integration/helpers";
import { reviewed } from "../tests/integration/reviewed";
import { resolve, Unavailable } from "../src/server/simulation/source";
import { Denied } from "../src/server/services/access";
import { approve } from "../src/server/scout/approval";
import { detail } from "../src/server/scout/inbox";
import { dispatch } from "../src/server/scout/dispatch";
import { respond } from "../src/server/scout/responses";
import { write } from "../src/server/services/requirements";
import { sample } from "../src/domain/coalition/sample";
import { gift, input } from "../src/domain/simulation/gift";
import { aggregate } from "../src/domain/simulation/batch";
import { execute } from "../src/domain/simulation/run";
import type { Result } from "../src/domain/simulation/outcome";
const obj = z.record(z.string(), z.unknown());
const label = { id: z.string().min(1), name: z.string().min(1), expect: obj };
const schema = z.strictObject({
  schema: z.literal("relay.phase10.simulation.v1"),
  synthetic: z.literal(true),
  rules: z.array(z.string()),
  base: input,
  cases: z.array(z.strictObject({ ...label, replace: obj })).length(52),
  ensembles: z
    .array(
      z.strictObject({
        ...label,
        members: z.array(z.strictObject({ case: z.string(), weight: z.int().positive() })).min(1),
      }),
    )
    .length(6),
});
async function boundary(data: z.infer<typeof input>) {
  const { a, s, call, ref, cleanup } = await reviewed();
  let withdrawn = false;
  try {
    const buyer = data.access ? a : await fixture();
    const original = await run(a, (c) => resolve(c, ref));
    if (!data.publicationVisible) {
      await cleanup();
      withdrawn = true;
    }
    if (!data.revisionCurrent) await run(a, (c) => write(c, { type: "edit", id: ref.id, version: 3 }));
    let clock = new Date();
    if (!data.quoteCurrent) {
      const { threads } = await call({ operation: "draft", head: ref.head });
      const id = threads![0],
        d = await run(a, (c) => detail(c, { id, side: "buyer" }));
      const approved = await run(a, (c) =>
        approve(c, { id, version: d.version, digest: d.review!.digest, explicit: true }),
      );
      await run(a, (c) => dispatch(c, approved));
      const view = await run(s, (c) => detail(c, { id, side: "supplier" }));
      const o = sample(original.graph.tasks[0], "fixture");
      o.quote!.terms!.end = new Date(Date.now() + 3600000).toISOString();
      await run(s, (c) =>
        respond(c, {
          operation: "submit",
          version: view.version,
          id,
          request: crypto.randomUUID(),
          data: {
            quote: o.quote,
            declaration: o.terms,
            answers: view.visible.questions.map((q) => ({
              id: q.id,
              state: "CONFIRMED_BY_SUPPLIER",
              value: "yes",
            })),
          },
        }),
      );
      const { source } = await call({ operation: "preview" });
      const settings = { confirmed: true, stamp: source!.stamp, filters: original.settings };
      const { result } = await call({ ...settings, operation: "search" });
      const p = result!.plans[0];
      await call({
        ...settings,
        operation: "save",
        head: 1,
        choice: p.choice,
        selection: p.assignments.map(({ id, count }) => ({ id, count })),
      });
      ref.head++;
      const current = await run(a, (c) => resolve(c, ref));
      assert(current.parts[0].candidate.quote);
      clock = new Date(Date.now() + 3600001);
    }
    try {
      await run(buyer, (c) => resolve(c, ref, false, clock));
      return { status: "ALLOWED" };
    } catch (e) {
      if (e instanceof Unavailable) return { status: "SOURCE_UNAVAILABLE" };
      if (e instanceof Denied) return { status: e.status === 409 ? "STALE" : "DENIED" };
      throw e;
    }
  } finally {
    if (!withdrawn) await cleanup();
  }
}
async function evaluate(raw: unknown) {
  const v = input.safeParse(raw);
  if (!v.success) return { status: "INVALID" } as const;
  const b = v.data;
  if (!b.access || !b.publicationVisible || !b.revisionCurrent || !b.quoteCurrent) return boundary(b);
  return execute(gift(b), {}, { eventLimit: b.eventLimit }, () => b.cancelled);
}
async function main() {
  assert.equal(process.env.RELAY_TARGET, "test");
  assert.equal(process.env.RELAY_AI_ENABLED, "false");
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    throw Error("Offline");
  };
  const data = schema.parse(corpus);
  const map = new Map<string, Result>();
  const checks: Record<string, number> = {};
  const verify = (label: string, result: object, expected: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual(Reflect.get(result, key), value, label + " " + key);
      checks[key] = (checks[key] ?? 0) + 1;
    }
  };
  assert.equal(new Set([...data.cases, ...data.ensembles].map((c) => c.id)).size, 58);
  const byStatus: Record<string, number> = {};
  for (const c of data.cases) {
    const r = await evaluate({ ...data.base, ...c.replace });
    verify(c.id, r, c.expect);
    byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    if ("arrivalH" in r) map.set(c.id, r as Result);
  }
  assert.equal(map.size, 40);
  for (const e of data.ensembles) {
    const r = aggregate(
      e.members.map((m) => {
        const result = map.get(m.case);
        assert(result);
        return { result, weight: m.weight };
      }),
    );
    verify(e.id, r, e.expect);
  }
  assert.equal(requests, 0);
  console.log(
    JSON.stringify({
      simulation: {
        individual: data.cases.length,
        commercial: map.size,
        groups: data.ensembles.length,
        byStatus,
        checks,
        requests,
      },
    }),
  );
}
process.exitCode = 1;
main()
  .finally(close)
  .then(() => {
    process.exitCode = 0;
  })
  .catch((error) =>
    console.error(
      "Error:",
      error instanceof assert.AssertionError ? error.message : error.constructor.name,
    ),
  );
