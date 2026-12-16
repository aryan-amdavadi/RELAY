import assert from "node:assert/strict";
import { isolated } from "./matching-fixtures";
import { network } from "./scout-network";
import { create, change } from "../src/server/scout/threads";
import { approve } from "../src/server/scout/approval";
import { dispatch } from "../src/server/scout/dispatch";
import { inbox, detail } from "../src/server/scout/inbox";
import { respond } from "../src/server/scout/responses";
import { follow } from "../src/server/scout/follow";
import { evaluateReply } from "../src/server/scout/evaluate";
import { Denied } from "../src/server/services/access";
import { inputs } from "../tests/fixtures/matching";
import { evaluate } from "../src/domain/matching/engine";
import { coverage } from "../src/domain/scout/questions";
let requests = 0;
globalThis.fetch = async () => {
  requests++;
  throw Error("Offline");
};
process.exitCode = 1;
void isolated(async (c) => {
  const { b, o, c: t } = inputs({});
  const changes = [
    { finalOrderTotalMinor: null },
    { latestArrival: null },
    { personalizationSupport: null },
    { maximum: 100 },
  ];
  const isolatedGaps = changes.map((change) => {
    const decision = evaluate(b, { ...o, ...change }, { asOf: t.asOf, timeZone: t.timeZone });
    return decision.outcome === "CONFLICT"
      ? "conflict"
      : coverage(b, decision.checks, "synthetic")
          .asks.map((a) => a.category)
          .join(",");
  });
  assert.deepEqual(isolatedGaps, ["budget", "delivery", "personalization", "conflict"]);
  const net = await network(c);
  let open = 0,
    covered = 0,
    generated = 0,
    delivered = 0,
    answered = 0,
    resolved = 0,
    blocked = 0,
    mapped = 0,
    privateChecks = 0,
    accepted = 0;
  const denied = async (fn: () => Promise<unknown>) => {
    await assert.rejects(fn, Denied);
    blocked++;
  };
  for (const [i, { s, target, row }] of net.entries()) {
    if (i === 3) {
      assert.equal(row.outcome, "CONFLICT");
      await denied(() => create(c, { target }));
      continue;
    }
    const d = await create(c, { target });
    const { id, digest, version, plan } = d;
    const proof = { id, digest, version, explicit: true };
    assert.equal(new Set(plan.asks.map((q) => q.id)).size, plan.asks.length);
    for (const q of plan.asks) {
      assert.ok(
        q.ids.every((k) => row.checks.some((x) => x.id === k && x.verdict === "UNKNOWN" && x.mandatory)),
      );
      mapped++;
    }
    open += plan.open;
    covered += plan.covered;
    generated += plan.asks.length;
    assert.equal((await inbox(s, { side: "supplier" })).rows.length, 0);
    await denied(() => dispatch(c, proof));
    if (i === 2) {
      await change(c, { id, version, operation: "cancel" });
      await denied(() => dispatch(c, proof));
      continue;
    }
    const approved = await approve(c, proof);
    await denied(() => dispatch(net[3].s, approved));
    const receipt = await dispatch(c, approved);
    assert.deepEqual(await dispatch(c, approved), receipt);
    const d2 = await detail(s, { id, side: "supplier" });
    assert.ok(!JSON.stringify(d2).includes("45000") && !JSON.stringify(d2).includes("Ahmedabad"));
    privateChecks++;
    delivered += d2.visible.questions.length;
    const data = {
      answers: [{ id: "capacity", state: "CONFIRMED_BY_SUPPLIER", value: i ? "100" : "200" }],
    };
    const cmd = { id, version: 3, operation: "submit", request: crypto.randomUUID(), data };
    await assert.rejects(
      () => respond(s, { ...cmd, data: { answers: [{ ...data.answers[0], id: "foreign" }] } }),
      Denied,
    );
    await respond(s, cmd);
    accepted++;
    const review = { id, version: 4, response: 1, reviewed: true };
    await assert.rejects(() => evaluateReply(net[3].s, review), Denied);
    const result = await evaluateReply(c, review);
    answered += result.claims.filter((x) => x.answered).length;
    resolved += result.claims.filter((x) => x.resolved).length;
    assert.equal(result.after, i ? "CONFLICT" : "NEEDS_CONFIRMATION");
    const next = await follow(c, { id, version: 4 });
    assert.ok(!next.plan.asks.some((q) => q.id === "capacity"));
    await denied(() => dispatch(c, { ...proof, version: next.version, digest: next.digest }));
  }
  const receipts = (await c.db.query("select count(*)::int n from inquiry_delivery")).rows[0].n;
  assert.equal(receipts, 2);
  assert.equal(requests, 0);
  assert.equal(open, covered);
  assert.equal(mapped, generated);
  console.log(
    JSON.stringify({
      isolatedGaps,
      open,
      covered,
      generated,
      mapped,
      delivered,
      answered,
      resolved,
      privateChecks,
      blocked,
      accepted,
      receipts,
      requests,
    }),
  );
}).then(() => {
  process.exitCode = 0;
});
