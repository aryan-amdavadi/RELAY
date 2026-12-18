import assert from "node:assert/strict";
import { find } from "../src/domain/alternatives/find";
import { fixture } from "../src/domain/alternatives/fixture";
import { settings, balanced, type Study } from "../src/domain/alternatives/contracts";
import { technical } from "../src/domain/alternatives/process";
import { verdict } from "../src/domain/alternatives/constraints";
import { rank } from "../src/domain/alternatives/rank";
import type { Variant } from "../src/domain/alternatives/substitution";
import { scenario } from "../src/domain/simulation/model";
import { gift, sample } from "../src/domain/simulation/gift";
import { adjust } from "../src/domain/alternatives/logistics";
import { execute } from "../src/domain/simulation/run";
import { fingerprint } from "../src/server/intelligence/dna";
import { alternatives, command } from "../src/server/alternatives/service";
import { reviewed } from "../tests/integration/reviewed";
import { run, fixture as account } from "../tests/integration/helpers";
import { detail } from "../src/server/scout/inbox";
import { close } from "../src/server/db";
import { Denied } from "../src/server/services/access";
// Independent expectations for the numbered Phase 11 families. Synthetic only.
const fields: Record<number, number> = {};
function check(n: number, actual: unknown, expected: unknown) {
  assert.deepStrictEqual(actual, expected, "Scenario " + n);
  fields[n] = (fields[n] ?? 0) + 1;
}
const evaluate = (x: Study, config: object = {}, stop = () => false) =>
  find(x, { categories: ["supplier"], ...config }, fingerprint, stop).report;
const row = (change: (o: Study["options"][number]) => void) => {
  const x = fixture();
  change(x.options[1]);
  return evaluate(x).rows[0];
};
function domain() {
  const base = evaluate(fixture());
  check(1, base.baseline.status, "FEASIBLE");
  check(1, base.baseline.after?.completion, 120);
  const x = fixture();
  x.options.pop();
  x.options[0].terms.capacity = 10;
  const empty = evaluate(x);
  check(2, empty.feasible, 0);
  check(2, empty.baseline.status, "REJECTED");
  check(3, base.rows[0].status, "FEASIBLE");
  check(3, base.rows[0].difference.moved, 150);
  check(5, row((o) => (o.terms.capacity = null)).status, "CONDITIONAL");
  check(6, row((o) => (o.fresh = false)).sources[0].state, "stale");
  check(6, row((o) => (o.fresh = false)).score, null);
  const hidden = fixture();
  hidden.options[1].scope = "foreign";
  check(7, evaluate(hidden).rows.length, 0);
  check(8, row((o) => (o.terms.capacity = 149)).status, "REJECTED");
  const split = fixture();
  for (const o of split.options) {
    o.quantity = 75;
    o.quote!.quantity = 75;
    o.terms.capacity = 75;
  }
  const pair = () => evaluate(split, { categories: ["supplier", "allocation"] });
  check(9, pair().rows[0].after?.usable, 150);
  check(9, pair().rows[0].status, "FEASIBLE");
  check(10, row((o) => (o.terms.minimum = 151)).status, "REJECTED");
  split.options[1].terms.resource = "one";
  check(11, pair().feasible, 0);
  const v: Variant = {
    schema: 1,
    kind: "material",
    from: "Rigid board",
    to: "B",
    process: "Manufacture",
    validThrough: "2027-01-01",
    approval: false,
    duration: 4,
    extra: 0,
    attributes: {
      material: true,
      geometry: true,
      tolerance: true,
      volume: true,
      surface: true,
      tooling: true,
      throughput: true,
      quality: true,
      certification: true,
    },
  };
  const tech = (p: Partial<Variant>) =>
    verdict(technical(fixture().parts[0], { ...v, ...p }, "2026-12-17", true));
  check(4, tech({ attributes: { ...v.attributes, certification: false } }), "REJECTED");
  check(12, tech({}), "FEASIBLE");
  check(13, tech({ approval: true }), "APPROVAL");
  check(14, tech({ attributes: { material: false } }), "REJECTED");
  check(15, tech({ from: "B", to: "Rigid board" }), "REJECTED");
  const proc = { kind: "process" as const, from: "Manufacture" };
  check(16, tech(proc), "FEASIBLE");
  check(17, tech({ ...proc, attributes: { ...v.attributes, tolerance: false } }), "REJECTED");
  check(18, tech({ ...proc, attributes: { quality: true } }), "CONDITIONAL");
  for (const [id, h, arrival] of [
    [19, 216, 264],
    [20, 312, 360],
  ]) {
    const m = gift({ ...sample, pickupPeriodH: 96, inspectionH: 25 });
    const time = () => {
      const r = execute(m);
      return "arrivalH" in r ? r.arrivalH : null;
    };
    check(id, time(), 336);
    adjust(
      m,
      "deliver",
      { ...v, kind: "transport", duration: 2, departures: [h] },
      m.start.slice(0, 10),
    );
    check(id, time(), arrival);
  }
  const schedule = fixture();
  schedule.options[0].terms.alternates = [{ ...v, kind: "schedule", from: "make", duration: 13 }];
  check(21, evaluate(schedule, { categories: ["schedule"] }).rows[0].status, "REJECTED");
  const joint = fixture(true);
  joint.options[0].terms.fits = false;
  const paths = () => evaluate(joint, { categories: ["coalition"] });
  check(22, paths().rows[0].status, "FEASIBLE");
  check(22, paths().rows[0].difference.added, 1);
  joint.options[1].terms.handoff!.route = false;
  joint.options[2].terms.accepts = false;
  check(
    23,
    paths().rows.find((a) => a.sources[0].name.endsWith("two") && a.sources[1].name.endsWith("one"))
      ?.status,
    "REJECTED",
  );
  joint.options[2].terms.fits = false;
  check(24, paths().feasible, 1);
  check(24, paths().rows[0].change.delta.length, 2);
  const multi = evaluate(fixture(true));
  check(
    25,
    Math.min(...multi.rows.filter((r) => r.change.delta.length === 1).map((r) => r.burden)) <
      multi.rows.find((r) => r.change.delta.length === 2)!.burden,
    true,
  );
  check(
    26,
    row((o) => {
      o.quote!.base = 100;
      o.terms.quality = false;
    }).score,
    null,
  );
  check(
    27,
    row((o) => {
      o.terms.duration = [1, 1];
      o.terms.quality = null;
    }).status,
    "CONDITIONAL",
  );
  const points = [
    [100, 4],
    [90, 5],
    [110, 6],
    [100, 4],
    [1, 1],
  ].map(([cost, delivery], i) => ({
    key: String(i),
    status: i === 4 ? ("REJECTED" as const) : ("FEASIBLE" as const),
    dimensions: { ...balanced, cost, delivery },
  }));
  const price = rank(points, { ...balanced, cost: 100 }),
    fast = rank(points, { ...balanced, delivery: 100 });
  check(
    28,
    price.filter((p) => p.frontier).map((p) => p.key),
    ["1", "0", "3"],
  );
  check(29, price.find((p) => p.key === "2")?.dominatedBy, "0");
  check(
    30,
    fast.slice(0, 2).map((p) => p.key),
    ["0", "3"],
  );
  check(31, [price[0].key, fast[0].key], ["1", "0"]);
  check(32, fast.at(-1)?.score, null);
  check(32, price.at(-1)?.status, "REJECTED");
  const shock = fixture();
  shock.cases = [scenario.parse({ reject: 1 })];
  check(33, evaluate(shock).rows[0].status, "REJECTED");
  const narrow = fixture();
  narrow.graph.deadline = 5;
  check(34, evaluate(narrow).rows[0].risk.oneDay, "CONFLICT");
  check(
    35,
    pair().rows.some((r) => r.risk.shared > 0 && r.score === null),
    true,
  );
  check(36, evaluate(fixture(true), { budget: 1 }).scope.termination, "EXHAUSTED");
  check(37, evaluate(fixture(), {}, () => true).scope.termination, "CANCELLED");
  check(38, fingerprint(base), fingerprint(evaluate(fixture())));
  check(49, settings.safeParse({ budget: 1000000 }).success, false);
  check(50, command.safeParse({ source: "bad" }).success, false);
  check(51, row((o) => (o.terms.fits = null)).score, null);
  check(52, empty.explanation.includes("Review permitted categories"), true);
}

async function database() {
  const { a, s, ref, cleanup, call: plans, save } = await reviewed();
  let removed = false;
  try {
    const call = (data: object, user = a) => run(user, (c) => alternatives(c, { source: ref, ...data }));
    const deny = async (n: number, f: Promise<unknown>) => {
      try {
        await f;
      } catch (e) {
        check(n, e instanceof Denied, true);
        return;
      }
      check(n, "allowed", "denied");
    };
    const { stamp } = await call({ operation: "open" });
    const config = { categories: ["specification"], extension: 2 };
    const r = await call({ operation: "run", stamp, config });
    const choice = r.report!.rows[0].key;
    const data = { stamp, config, request: crypto.randomUUID(), revision: 0, selected: [choice] };
    check(41, (await call({ ...data, operation: "save" })).latest, 1);
    await deny(41, call({ ...data, operation: "view", revision: 1 }, await account()));
    await deny(42, call({ ...data, operation: "view", revision: 1 }, s));
    await deny(43, call({ ...data, operation: "export" }, s));
    const approval = {
      ...data,
      operation: "approve",
      choice,
      request: crypto.randomUUID(),
      revision: 1,
      explicit: true,
    };
    await deny(44, call({ ...approval, choice: "1".repeat(64) }));
    check(45, (await call(approval)).approved, choice);
    await deny(45, call({ ...approval, config: { ...config, extension: 4 } }));
    const draft = await call({
      ...approval,
      operation: "draft",
      revision: 2,
      request: crypto.randomUUID(),
    });
    check(
      47,
      (await run(a, (c) => detail(c, { id: draft.threads[0], side: "buyer" }))).delivered,
      false,
    );
    await deny(
      48,
      call({ ...approval, operation: "handoff", revision: 3, request: crypto.randomUUID() }),
    );
    const latest = await call({ operation: "open" });
    check(48, latest.latest, 3);
    check(46, latest.stamp, stamp);
    await plans({ ...save, head: 1 });
    await deny(39, call({ operation: "open" }));
    ref.head = 2;
    const next = await call({ operation: "open" });
    await cleanup();
    removed = true;
    await deny(40, call({ operation: "export", stamp: next.stamp, config }));
  } finally {
    if (!removed) await cleanup();
  }
}
async function main() {
  assert.equal(process.env.RELAY_TARGET, "test");
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    throw Error("Offline only");
  };
  domain();
  await database();
  assert.equal(requests, 0);
  assert.equal(Object.keys(fields).length, 52);
  console.log(
    JSON.stringify({
      alternatives: {
        schema: 1,
        synthetic: true,
        passed: 52,
        fields,
        assertions: Object.values(fields).reduce((n, m) => n + m, 0),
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
  .catch((e) =>
    console.error("Error:", e instanceof assert.AssertionError ? e.message : e.constructor.name),
  );
