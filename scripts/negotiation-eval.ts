// v1. Independent synthetic expectations for the numbered Phase 12 cases.
import assert from "node:assert/strict";
import { example } from "../src/domain/pricing/example";
import { offer } from "../src/domain/pricing/contracts";
import { normalize } from "../src/domain/negotiation/normalize";
import { exposure } from "../src/domain/negotiation/cost";
import { policy, balanced, type Change } from "../src/domain/negotiation/contracts";
import { barriers } from "../src/domain/negotiation/limits";
import { evaluate } from "../src/domain/negotiation/evaluate";
import { fallback } from "../src/domain/negotiation/fallback";
import { prices } from "../src/domain/negotiation/prices";
import { zone } from "../src/domain/negotiation/zone";
import { rank } from "../src/domain/negotiation/rank";
import { equivalent } from "../src/domain/negotiation/meso";
import { negotiate } from "../src/domain/negotiation/negotiate";
import { replay } from "../src/domain/negotiation/replay";
import { draft } from "../src/domain/negotiation/draft";
import { answer, record } from "../src/domain/negotiation/rounds";
import { interpret } from "../src/domain/negotiation/response";
import { trajectory } from "../src/domain/negotiation/trajectory";
import { fingerprint } from "../src/server/intelligence/dna";
import { command, negotiation } from "../src/server/negotiation/service";
import { fixture, run } from "../tests/integration/helpers";
import { commercial } from "../tests/integration/negotiation-fixture";
import { close } from "../src/server/db";
import { Denied } from "../src/server/services/access";
const fields: Record<number, number> = {};
function check(id: number, a: unknown, b: unknown) {
  assert.deepEqual(a, b, "Scenario " + id + " field " + ((fields[id] ?? 0) + 1));
  fields[id] = (fields[id] ?? 0) + 1;
}
function domain() {
  const source = example(),
    original = fingerprint(source);
  const norm = (o: Record<string, unknown> = {}, terms: Record<string, unknown> = {}) =>
      normalize(example(o, terms)),
    x = norm(),
    target = { unit: 26000 };
  const cfg = (request: Change = {}, more: object = {}) =>
    policy.parse({ allow: Object.keys(request), request, ...more });
  const p = cfg(target);
  const study = { input: source, entries: [], stamp: "fixture", others: [] };
  const search = (request: Change = target, more: object = {}) =>
    negotiate(study, cfg(request, more), fingerprint);
  check(1, x.terms.unitPrice, 29000);
  check(1, exposure(x).total, 4350000);
  const tier = norm(
    { unitMinor: null },
    {
      tierMode: "ALL",
      tiers: [
        { from: 1, to: 149, amount: 29000 },
        { from: 150, to: null, amount: 24000 },
      ],
    },
  );
  check(2, tier.d.lower, 3600000);
  check(2, tier.d.cost?.trace[0].units, 150);
  const fee = (key: string, amount: number | null, disposition = "EXTRA") =>
    norm({}, { extras: [{ key, amount, disposition }] });
  check(3, fee("tooling", 234).d.upper, 4350234);
  check(3, fee("tooling", 234).d.cost?.trace[1].low, 234);
  for (const [id, key] of [
    [4, "freight"],
    [5, "tax"],
  ] as const) {
    const a = fee(key, null);
    check(id, a.d.upper, null);
    check(id, a.unknown.includes(key), true);
  }
  const bad = norm({ statedTotalMinor: 7 });
  check(6, bad.contradictions.includes("TOTAL_MISMATCH"), true);
  check(6, bad.d.eligible, false);
  const expired = norm({ now: "2029-02-01T00:00:00Z" });
  check(7, expired.validity, "EXPIRED");
  check(7, expired.d.eligible, false);
  const foreign = norm({ currency: "USD" });
  check(8, foreign.d.budget, "UNKNOWN");
  check(8, evaluate(foreign, p, target).status, "INFEASIBLE");
  check(9, exposure(fee("setup", 75)).unit, 29001);
  check(9, exposure(fee("setup", 74)).unit, 29000);
  check(10, offer.safeParse({ ...source, unitMinor: -1 }).success, false);
  check(10, policy.safeParse({ maximum: -1 }).success, false);
  check(11, p.request.unit, 26000);
  check(11, p.allow, ["unit"]);
  check(12, barriers(x, { ...p, maximum: 4000000 }).fail, ["Total ceiling"]);
  check(13, barriers(fee("deposit", 999, "ADVANCE"), { ...p, maxDeposit: 90 }).fail, [
    "Deposit ceiling",
  ]);
  check(13, barriers(x, { ...p, maxDeposit: 90 }).missing, ["Deposit ceiling"]);
  check(14, barriers(x, { ...p, deadline: "2026-12-25" }).fail, ["Delivery boundary"]);
  check(15, policy.safeParse({ allow: ["unit"], prohibit: ["unit"] }).success, false);
  check(16, cfg().allow, []);
  check(16, cfg().weights.cost, 35);
  const review = search(target, { approve: ["unit"] }).rows[0];
  check(17, review.status, "APPROVAL");
  check(17, review.score, null);
  const hard = search(target, { maximum: 1, weights: { ...balanced, cost: 100 } });
  check(18, hard.scope.feasible, 0);
  check(18, hard.rows[0].score, null);
  const other = norm({ unitMinor: 24000 }),
    weak = norm({ availability: "UNKNOWN" }),
    strong = fallback(x, p, [other]);
  check(19, strong.stronger, true);
  check(19, strong.best?.high, 3600000);
  check(20, fallback(x, p, [weak]).best?.kind, "Retain");
  check(20, fallback(x, p, [weak]).choices[1].usable, false);
  check(21, fallback(weak, p, []).best, null);
  check(21, fallback(weak, p, []).stop, "Defer without agreement");
  check(22, fallback(x, p, [expired]).choices[1].usable, false);
  assert.throws(() => normalize({ ...source, visible: false }));
  check(23, prices(x, []).n, 0);
  check(24, strong.best?.kind, "Other offer");
  check(24, prices(x, [other]).n, 1);
  check(25, prices(x, [foreign]).incompatible, 1);
  check(26, weak.d.eligible, false);
  check(26, weak.unknown.includes("AVAILABILITY_UNKNOWN"), true);
  const volume = negotiate({ ...study, input: tier.input }, cfg({ quantity: 160 }), fingerprint);
  check(27, volume.leverage[0].subject, "Volume");
  check(27, volume.leverage[0].disclose, false);
  check(28, search().leverage, []);
  check(29, zone(300, { amount: 250, basis: "confirmed" }).outcome, "SUPPORTED");
  check(30, search().zone.outcome, "INSUFFICIENT");
  check(31, zone(100, { amount: 99, basis: "conditional" }).outcome, "CONDITIONAL");
  check(31, search(target, { floor: 100 }).zone.outcome, "HYPOTHETICAL");
  check(32, zone(300, { amount: 310, basis: "hypothetical" }).outcome, "NONE");
  check(33, prices(x, [other]).range, null);
  check(34, prices(x, [other, x]).range, [24000, 29000]);
  check(34, prices(x, [other, x]).spread, 5000);
  check(35, prices(x, [norm({ product: "other" })]).n, 0);
  check(36, prices(x, [expired]).stale, 1);
  const result = search(),
    win = result.rows[0];
  check(37, win.status, "FEASIBLE");
  check(37, win.cost.total, 3900000);
  check(37, win.difference.saving, 450000);
  check(38, hard.rows[0].status, "INFEASIBLE");
  check(38, hard.rows[0].fail.includes("Total ceiling"), true);
  const qty = { quantity: 160, unit: 24000 },
    q = cfg(qty, { concessions: 1 });
  const big = evaluate(norm({}, { minimum: 100 }), q, qty, 0, 200);
  check(39, big.terms.quantity, 160);
  check(39, big.fail, []);
  check(39, big.cost.total, 3840000);
  check(40, evaluate(x, q, qty, 0, 159).fail.includes("Capacity exceeded"), true);
  check(41, search({ days: 30 }).rows[0].cost.days, 30);
  check(42, big.plan.steps[0].reciprocal, ["unit"]);
  check(42, big.plan.remaining, 0);
  check(43, evaluate(x, cfg(), target).fail.includes("Unpermitted term"), true);
  check(44, evaluate(x, { ...q, approve: ["quantity"] }, qty).plan.approval, true);
  check(44, evaluate(x, { ...q, approve: ["quantity"] }, qty).status, "APPROVAL");
  check(45, evaluate(x, q, qty, 1).status, "INFEASIBLE");
  check(46, search({ unit: 26000, quantity: 150 }).rows.length, 1);
  check(46, search({ unit: 26000, quantity: 150 }).rows[0].key, win.key);
  check(47, win.dimensions.change, 1);
  check(48, search({}).rows.length, 0);
  check(48, search({}).advice.startsWith("No counteroffer"), true);
  const pts = [
    [10, 4],
    [8, 6],
    [12, 7],
    [1, 1],
    [10, 4],
  ].map(([cost, delivery], i) => ({
    key: String(i),
    status: i === 3 ? ("INFEASIBLE" as const) : ("FEASIBLE" as const),
    dimensions: { ...balanced, cost, delivery },
  }));
  const ranked = rank(pts, balanced),
    fast = rank(pts, { ...balanced, delivery: 100 });
  check(49, equivalent(ranked, 0).set, ["0", "4"]);
  check(49, ranked[1].frontier, true);
  check(50, equivalent(ranked.slice(0, 2), 0).set, []);
  check(51, ranked.at(-1)?.key, "3");
  check(51, ranked.at(-1)?.score, null);
  check(52, fast[0].dimensions.cost, 10);
  check(52, fast[0].dimensions.delivery, 4);
  check(53, ranked.find((x) => x.key === "2")?.dominatedBy, "0");
  check(
    54,
    fast.slice(0, 2).map((a) => a.key),
    ["0", "4"],
  );
  check(55, ranked[0].key, "1");
  check(55, fast[0].key, "0");
  const bounded = search({ unit: 27000, days: 10 }, { budget: 1 });
  check(56, bounded.scope.termination, "EXHAUSTED");
  check(56, bounded.scope.evaluated, 1);
  const cancel = negotiate(study, p, fingerprint, () => true);
  check(57, cancel.rows, []);
  check(57, cancel.scope.termination, "CANCELLED");
  check(58, fingerprint(result), fingerprint(search()));
  check(59, replay(x, big)?.after.usable, 160);
  check(59, replay(x, big)?.after.status, "UNRESOLVED");
  const late = evaluate(x, cfg({ shift: 4 }, { concessions: 1 }), { shift: 4 });
  check(60, replay(x, late)?.after.time, "FAIL");
  check(60, replay(x, late)?.before.time, "PASS");
  check(61, result.scope.simulations, 0);
  check(61, win.simulation, null);
  check(62, replay(x, late)?.after.status, "CONFLICT");
  check(62, late.status, "INFEASIBLE");
  const better = negotiate({ ...study, others: [other.input] }, p, fingerprint);
  check(63, better.advice.startsWith("Consider fallback"), true);
  check(63, better.batna.best?.high, 3600000);
  const read = (a: object) => interpret(x, p, target, answer.parse(a));
  const movement = read({ state: "changed", terms: { unit: 27000 } });
  check(65, movement.binding, false);
  check(65, movement.evaluation.cost.total, 4050000);
  check(66, read({ state: "ambiguous" }).guidance, "Clarify");
  check(66, read({ state: "ambiguous" }).accepted, []);
  check(67, read({ state: "conditional", requires: ["inspection"] }).guidance, "Clarify");
  const entry = record.parse({
    schema: 1,
    source: { brief: crypto.randomUUID(), inquiry: crypto.randomUUID(), revision: 1, number: 1 },
    action: "response",
    config: p,
    selected: [win.key],
    choice: win.key,
    proposal: target,
    answer: { state: "changed", terms: { unit: 27500 } },
    signature: original,
    results: [],
    parent: 0,
    conceded: 0,
  });
  const timeline = trajectory(x, p, [entry, { ...entry, parent: 1 }]);
  check(68, timeline.last?.repeated, true);
  check(68, timeline.last?.movement, 0);
  check(69, timeline.last?.stalled, true);
  check(69, timeline.last?.distance, 1500);
  check(70, hard.advice.startsWith("Walk away"), true);
  const priv = negotiate(
    { ...study, others: [other.input] },
    cfg(target, { maximum: 4444444, floor: 1234567 }),
    fingerprint,
  );
  const msg = draft(priv, [priv.rows[0].key]);
  check(75, /4444444|44,444|1234567|12,345/.test(msg), false);
  check(75, msg.includes("₹260.00"), true);
  check(76, /24000|240\.00|competing|BATNA|stamp/i.test(msg), false);
  check(78, fingerprint(source), original);
  check(80, command.safeParse({ source: {}, operation: "accept" }).success, false);
  check(80, policy.safeParse({ budget: 129 }).success, false);
}
async function database() {
  const { ref, a, s, cleanup } = await commercial(true);
  try {
    const call = (params: object, u = a) => run(u, (c) => negotiation(c, { source: ref, ...params }));
    const deny = async (id: number, work: Promise<unknown>) => {
      try {
        await work;
      } catch (e) {
        check(id, e instanceof Denied, true);
        return;
      }
      check(id, true, false);
    };
    await deny(64, call({ source: { ...ref, plan: 3, simulation: 9 }, operation: "open" }));
    const { session, stamp } = await call({ operation: "open" });
    const q = { session, stamp, config: { allow: ["unit"], request: { unit: 25000 } } };
    const r = await call({ ...q, operation: "run" }),
      choice = r.report.rows[0].key;
    const data = {
      ...q,
      selected: [choice],
      revision: 0,
      request: crypto.randomUUID(),
      operation: "save",
    };
    check(71, (await call(data)).latest, 1);
    const view = { ...q, revision: 1, operation: "view" };
    await deny(71, call(view, await fixture()));
    await deny(72, call(view, s));
    await deny(72, call({ ...view, operation: "export" }, s));
    const next = { ...data, request: crypto.randomUUID(), revision: 1, choice, explicit: true };
    await deny(73, call({ ...next, operation: "response", answer: { state: "ambiguous" } }, s));
    await deny(74, call({ ...next, operation: "approval", choice: "f".repeat(64) }));
    const preview = (await call({ ...next, operation: "preview" })).preview!;
    const before = () =>
      run(
        a,
        async (c) =>
          (
            await c.db.query("select count(*)::int n from inquiry_delivery where inquiry=$1", [
              ref.inquiry,
            ])
          ).rows[0].n,
      );
    const n = await before();
    const saved = await call({ ...next, operation: "draft", proof: preview.proof });
    check(77, saved.preview?.text.startsWith("UNSENT"), true);
    check(77, await before(), n);
    const handoff = { ...next, operation: "handoff", revision: 2, request: crypto.randomUUID() };
    const h = await call(handoff);
    check(79, h.handoff?.binding, false);
    check(79, (await call(handoff)).latest, 3);
    check(79, await before(), n);
    check(78, (await call({ operation: "open" })).report.baseline.terms.unitPrice, 26000);
  } finally {
    await cleanup();
  }
}
async function main() {
  assert.equal(process.env.RELAY_TARGET, "test");
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    throw Error("Offline");
  };
  domain();
  await database();
  assert.equal(requests, 0);
  assert.equal(Object.keys(fields).length, 80);
  console.log(
    JSON.stringify({
      negotiation: {
        version: 1,
        synthetic: true,
        passed: 80,
        fields,
        assertions: Object.values(fields).reduce((a, b) => a + b, 0),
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
