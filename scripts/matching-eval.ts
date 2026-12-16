import assert from "node:assert/strict";
import { retrievalQuery, seedQuery } from "../src/server/intelligence/retrieval";
import { held } from "../tests/fixtures/matching-holdout";
import { examples, runCase, inputs } from "../tests/fixtures/matching";
import { outcomes, type Check } from "../src/domain/matching/contracts";
import { questions } from "../src/domain/matching/explain";
import { compile } from "../src/domain/intent/compiler";
import { begin, revise } from "../src/domain/intent/versioning";
import { retrieve, poolFor } from "../src/server/matching/pool";
import { demand } from "../src/server/matching/map";
import { insert, isolated, instant, projection } from "./matching-fixtures";
const matrix = () => outcomes.map(() => [0, 0, 0]);
const development = matrix(),
  holdout = matrix();
let calls = 0,
  access = 0,
  asked = 0,
  required = 0,
  reasons = 0,
  nonPass = 0;
globalThis.fetch = async () => {
  calls++;
  throw Error("Offline evaluation");
};
function score(m: number[][], expected: string, actual: string) {
  const y = outcomes.findIndex((x) => x === expected),
    x = outcomes.findIndex((o) => o === actual);
  assert.ok(x >= 0 && y >= 0);
  m[y][x]++;
  assert.equal(actual, expected);
}
function coverage(b: ReturnType<typeof demand>, checks: Check[]) {
  const open = checks.filter((c) => c.mandatory && c.verdict === "UNKNOWN");
  const ids = questions(b, checks).flatMap((q) => q.ids);
  asked += open.filter((c) => ids.includes(c.id)).length;
  required += open.length;
}
async function evaluate() {
  for (const example of examples) {
    const r = runCase(example.changes);
    const expected = example.expect.outcome;
    if (["DENIED", "BLOCKED", "OMIT"].includes(expected)) {
      assert.deepEqual(r, { outcome: expected, checks: [] });
      access++;
      continue;
    }
    score(development, expected, r.outcome);
    const actual = Object.fromEntries(
      r.checks.filter((c) => c.mandatory && c.verdict !== "PASS").map((c) => [c.dimension, c.verdict]),
    );
    assert.deepEqual(actual, example.expect.nonPass ?? {});
    nonPass += Object.keys(actual).length;
    coverage(inputs(example.changes).b, r.checks);
  }
  await isolated(async (c) => {
    for (const h of held)
      await insert(
        c.db,
        h.id,
        projection(h.name, h.product, h.process, h.max, "limits" in h ? h.limits : ""),
        "status" in h ? h.status : "PUBLISHED",
      );
    const source = compile({
      text: "120 boxes chahiye in અમદાવાદ under ₹42000 within 12 days",
      now: instant.asOf,
      id: "held",
    });
    const intent = revise(begin(source), { type: "confirm" }, instant.asOf).at(-1)!.snapshot;
    const before = JSON.stringify(intent),
      b = demand(intent);
    assert.equal(b.quantity, 120);
    assert.equal(b.destination, "Ahmedabad");
    const visible = held.filter((h) => !("status" in h));
    const exhaustive = (
      await c.db.query(
        "select id from supplier where managed and lifecycle='PUBLISHED' and published=1 and not private and \"optIn\" order by id",
      )
    ).rows.map((x) => x.id);
    assert.deepEqual(
      exhaustive,
      visible.map((x) => x.id),
    );
    for (const term of [
      "VDP",
      "boxes",
      "Digital printing",
      "Variable-data printing",
      "Forming",
      "shirts",
      "none",
      "કાગળ",
    ]) {
      const query = async (q: ReturnType<typeof seedQuery>) =>
        (await c.db.query(q)).rows.map((r) => r.id);
      assert.deepEqual(await query(seedQuery(term)), await query(retrievalQuery(term)));
    }
    const top = (await retrieve(c, "VDP", 3)).ids;
    const { ids } = await retrieve(c, "VDP", 5);
    const relevant = visible.filter((h) => "relevant" in h && h.relevant);
    const found = relevant.filter((h) => ids.includes(h.id)).length;
    assert.equal(found, relevant.length);
    assert.deepEqual([...ids].sort(), exhaustive);
    const { all } = await poolFor(c, b, instant, 50);
    for (const h of held) {
      if ("status" in h) {
        assert.ok(!JSON.stringify(all).includes(h.name) && !ids.includes(h.id));
        access++;
        continue;
      }
      const r = all.find((x) => x.name === h.name)!;
      score(holdout, h.outcome, r.outcome);
      assert.ok(r.checks.some((k) => k.reason === h.reason));
      reasons++;
      coverage(b, r.checks);
    }
    assert.equal(JSON.stringify(intent), before);
    console.log({
      K: 5,
      topThreeHits: relevant.filter((h) => top.includes(h.id)).length,
      relevant: relevant.length,
      found,
      exhaustive: exhaustive.length,
    });
  });
  assert.equal(asked, required);
  assert.equal(calls, 0);
  console.log(
    JSON.stringify({ outcomes, development, holdout, nonPass, reasons, access, asked, required, calls }),
  );
}
process.exitCode = 1;
evaluate()
  .then(() => {
    process.exitCode = 0;
  })
  .catch((e) => {
    console.error(e.message);
  });
