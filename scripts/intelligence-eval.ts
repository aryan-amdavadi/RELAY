import { corpus, now } from "../src/demo/intelligence-fixtures";
import { heldOut } from "./intelligence-holdout";
import { buyerDraft } from "../src/domain/intelligence/buyer";
import { clarify } from "../src/domain/intelligence/ambiguity";
import { blocked } from "../src/server/intelligence/firewall";
import { cases, lab, retrievalMetrics } from "../src/server/intelligence/lab";
import assert from "node:assert/strict";
async function evaluate() {
  for (const set of [corpus, heldOut]) {
    let checks = 0,
      correct = 0,
      abstained = 0,
      spans = 0;
    for (const [text, expected] of set) {
      const d = buyerDraft({ text, id: "synthetic", now }),
        i = d.intent,
        f = i.fields,
        q = f.quantity.facts[0]?.count,
        b = f.budget.facts[0];
      assert.equal(i.confirmed, false);
      for (const c of i.constraints)
        for (const e of c.evidence) {
          spans++;
          assert.equal(text.slice(e.start, e.end), e.text);
        }
      const actual: Record<string, unknown> = {
        amount: q?.amount ?? null,
        items: q?.items,
        count: f.quantity.facts.length,
        normalized: q?.normalized,
        paise: b?.money?.paise,
        base: b?.money?.basePaise,
        operator: b?.operator,
        deadline: f.deadline.facts[0]?.date,
        ask: clarify(i).length > 0,
        ambiguous: d.ambiguous,
        reject: blocked(text),
        personalization: f.personalization.value,
        exclusion: !!f.exclusions.value,
      };
      for (const [k, v] of Object.entries(expected)) {
        checks++;
        if (actual[k] === v) correct++;
        else {
          if (actual[k] == null) abstained++;
          console.error("Mismatch", checks, k);
          if (k === "reject") throw Error("Unsafe input");
        }
      }
    }
    console.log({
      set: set === corpus ? "corpus-v1" : "holdout-v1",
      cases: set.length,
      correct,
      checks,
      abstained,
      spans,
    });
    assert.equal(correct, checks);
  }
  const expected = [
    "Synthetic provider",
    "Synthetic provider",
    "TIMEOUT",
    "INVALID_OUTPUT",
    "Budget exhausted",
    "Injection rejected",
  ];
  for (const [index, example] of cases.entries()) {
    const r = await lab(example);
    assert.equal(r.status, expected[index]);
    assert.ok(r.supplier.facts.some((f) => f.field === "outsourced"));
    if (index < 2) {
      assert.equal(r.review[0].outcome, index ? "CONFLICT" : "AGREEMENT");
      assert.equal(r.review[0].protection.mayWrite, false);
    } else assert.equal(r.review.length, 0);
  }
  const { lexical, expanded } = retrievalMetrics();
  assert.equal(expanded.recall, 1);
  assert.equal(expanded.precision, 1);
  console.log({ syntheticCases: cases.length, lexical, expanded });
}
// AbortSignal.timeout alone does not keep Node alive. Fail closed until every fixture finishes.
process.exitCode = 1;
const watchdog = setTimeout(() => {
  console.error("Evaluation exceeded its deadline");
  process.exit(1);
}, 30000);
evaluate()
  .then(() => {
    process.exitCode = 0;
  })
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : "Evaluation failed");
  })
  .finally(() => clearTimeout(watchdog));
