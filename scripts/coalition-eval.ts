import assert from "node:assert/strict";
import data from "../tests/fixtures/coalition-cases.json";
import { sample, sampleGraph, sampleTask, instant } from "../src/domain/coalition/sample";
import { evaluate, search } from "../src/domain/coalition/search";
import { comparePlans } from "../src/domain/coalition/frontier";
import { charge } from "../src/domain/pricing/contracts";
import { type Fee } from "../src/domain/coalition/model";
import { setup } from "../tests/integration/scout-fixtures";
import { run, fixture } from "../tests/integration/helpers";
import { plans } from "../src/server/coalition/plans";
import { write } from "../src/server/services/requirements";
import { detail } from "../src/server/scout/inbox";
import { Denied } from "../src/server/services/access";
import { close } from "../src/server/db";
function scenario(name: string) {
  const split = [
    "split-valid",
    "split-moq",
    "split-lot",
    "parallel-independent",
    "partial-quote-scope",
    "shared-machine",
    "shared-machine-unknown",
    "fractional-box",
  ].includes(name);
  const g = sampleGraph(!split),
    d = data.defaults;
  Object.assign(g, {
    budget: d.budgetPaise,
    deadline: d.deadlineDays,
    currency: d.currency,
    quantity: name === "shared-machine" ? 160 : d.quantity,
  });
  const count = split ? g.quantity / 2 : g.quantity;
  const a = sample(g.tasks[0], "Amber", d.baselineCostPaise / 2, count),
    b = sample(g.tasks.at(-1)!, "Blue", d.baselineCostPaise / 2, count);
  const parts = [a, b].map((candidate) => ({ candidate, count }));
  const h = b.terms.handoff!,
    q = b.quote!,
    t = q.terms!;
  const f = { identity: "setup", scope: "lab", amount: 1300, currency: "INR", source: "approved setup" };
  const fees: Fee[] = [];
  const run = () => evaluate(g, parts, "lab", instant, fees);
  let exact: number | undefined, day: number | undefined;
  switch (name) {
    case "serial-valid":
      exact = d.baselineCostPaise;
      day = d.baselineDurationDays;
      break;
    case "budget-boundary":
    case "one-paise-over":
      h.amount = name === "budget-boundary" ? 300000 : 300001;
      exact = 4200000 + h.amount;
      break;
    case "unknown-transfer-cost":
      h.amount = null;
      break;
    case "unknown-transfer-time":
      h.days = null;
      break;
    case "deadline-over":
    case "deadline-equal":
      day = name === "deadline-over" ? 13 : 12;
      b.terms.arrival = [day - 9, day - 9];
      break;
    case "cycle":
      g.tasks[0].inputs = [{ from: "print", format: b.format, unit: b.unit, ratio: 1 }];
      assert.throws(run, /cyclic/);
      return "invalid";
    case "missing-predecessor":
      g.tasks[1].inputs[0].from = "absent";
      assert.throws(run, /Missing/);
      return "invalid";
    case "quantity-short":
      parts[1].count--;
      break;
    case "split-valid":
      a.terms.minimum = b.terms.minimum = 50;
      break;
    case "split-moq":
      b.terms.minimum = 100;
      break;
    case "split-lot":
      b.terms.lot = 10;
      break;
    case "fractional-box":
      parts[1].count = 75.5;
      assert.throws(run, /int/);
      return "invalid";
    case "yield-loss":
      b.terms.yieldBps = 9933;
      parts[1].count = 149;
      break;
    case "assembly-ratio": {
      const base = sampleTask("base");
      g.tasks[0].product = a.product = a.quote!.line = "lid";
      base.product = "base";
      g.tasks.push(base);
      g.tasks[1].process = b.process = "Assemble";
      g.tasks[1].inputs.push({ from: base.id, format: base.format, ratio: 1, unit: base.unit });
      parts.push({ candidate: sample(base, "C", 1000, 149), count: 149 });
      break;
    }
    case "shared-machine":
      b.terms.resource = a.terms.resource;
      a.terms.capacity = b.terms.capacity = 150;
      assert.equal(run().pools[0].used, 160);
      break;
    case "shared-machine-unknown":
      a.terms.resource = null;
      break;
    case "parallel-independent":
      day = 5;
      break;
    case "third-party-input":
      b.terms.accepts = null;
      break;
    case "material-mismatch":
      b.terms.fits = false;
      break;
    case "facility-scope":
      b.supplier = a.supplier;
      b.terms.handoff = null;
      break;
    case "expired-quote":
      t.end = "2026-12-15T00:00:00Z";
      break;
    case "withdrawn-supplier":
      b.active = false;
      assert.equal(search(g, [a, b], "lab", instant).results.length, 0);
      return "excluded";
    case "partial-quote-scope":
      q.quantity = b.quantity = 150;
      break;
    case "unknown-tax":
      q.taxIncluded = "NO";
      assert.equal(run().cost.high, null);
      break;
    case "fixed-charge":
      fees.push(f, f);
      exact = 4201300;
      break;
    case "distinct-charge":
      fees.push(f, { ...f, identity: "die" });
      exact = 4202600;
      break;
    case "conditional-discount":
      q.base = 2500000;
      t.extras.push(
        charge.parse({
          key: "volume",
          amount: 150000,
          disposition: "DISCOUNT",
          condition: "annual threshold",
        }),
      );
      break;
    case "currency-mismatch":
      q.currency = "USD";
      break;
    case "truncated-search": {
      const r = search(g, [a, b], "lab", instant, { states: 1 });
      assert.equal(r.coverage.complete, false);
      assert.equal(r.coverage.optimality, "Best known only");
      return "incomplete";
    }
    case "pareto":
    case "dominated":
    case "single-supplier":
    case "tie": {
      const first = run();
      b.id += "2";
      if (name === "single-supplier") {
        b.supplier = a.supplier;
        b.terms.facility = a.terms.facility;
        b.terms.setup = 1;
      }
      if (name === "pareto" || name === "dominated") {
        q.base = 2300000;
        const n = name === "pareto" ? 2 : 5;
        b.terms.duration = [n, n];
      }
      const next = run(),
        r = comparePlans([next, first], "Cost");
      assert.equal(r.eligible.length, 2);
      assert.deepEqual(
        [next.cost.high, next.schedule.latest.day],
        name === "pareto" ? [4400000, 8] : name === "dominated" ? [4400000, 11] : [4200000, 10],
      );
      if (name === "single-supplier") {
        assert.deepEqual(r.baseline, [next]);
        assert.deepEqual(r.frontier, [next]);
      } else if (name === "dominated") assert.deepEqual(r.frontier, [first]);
      else {
        assert.equal(r.frontier.length, 2);
        assert.deepEqual(comparePlans([first, next], "Cost").frontier, r.frontier);
      }
      return "comparison";
    }
    default:
      throw Error("Unmapped case " + name);
  }
  const r = run();
  if (exact !== undefined) assert.deepEqual([r.cost.low, r.cost.high], [exact, exact]);
  if (day !== undefined) assert.equal(r.schedule.latest.day, day);
  return r.status;
}
async function boundaries() {
  assert.equal(process.env.RELAY_TARGET, "test");
  const { x, a, cleanup } = await setup(),
    id = x.id;
  const results = new Map<string, string>();
  try {
    const call = (data: object) => run(a, (c) => plans(c, { id, ...data }));
    const { source } = await call({ operation: "preview" });
    const input = { stamp: source!.stamp, confirmed: true, filters: { suppliers: [x.ref] } };
    const { result } = await call({ ...input, operation: "search" });
    const p = result!.plans[0];
    const save = {
      ...input,
      operation: "save",
      choice: p.choice,
      head: 0,
      selection: p.assignments.map(({ id, count }) => ({ id, count })),
    };
    await assert.rejects(
      call({ ...save, selection: [{ id: crypto.randomUUID(), count: 150 }] }),
      Denied,
    );
    results.set("forged-evidence", "denied");
    await call(save);
    await assert.rejects(
      run(await fixture(), (c) => plans(c, { id, operation: "read", head: 1 })),
      Denied,
    );
    results.set("cross-tenant", "denied");
    const { threads } = await call({ operation: "draft", head: 1 });
    assert.equal(threads?.length, 1);
    const view = await run(a, (c) => detail(c, { id: threads![0], side: "buyer" }));
    assert.equal(view.delivered, false);
    assert.equal(view.state, "DRAFT");
    const n = await run(
      a,
      async (c) =>
        (
          await c.db.query(
            "select count(*)::int n from inquiry_delivery d join inquiry i on i.id=d.inquiry where i.org=$1 and i.brief=$2",
            [c.org, id],
          )
        ).rows[0].n,
    );
    assert.equal(n, 0);
    results.set("no-auto-send", "privacy");
    assert.equal(view.visible.coalition?.quantity, 150);
    assert.doesNotMatch(
      JSON.stringify(view.visible),
      /budget|4500000|quoteMinor|competitor|supplierId/i,
    );
    results.set("private-budget", "privacy");
    await run(a, (c) => write(c, { type: "edit", id, version: 3 }));
    await run(a, (c) => write(c, { type: "confirm", id, version: 4 }));
    await assert.rejects(call({ operation: "read", head: 1 }), Denied);
    results.set("stale-requirement", "stale");
    return results;
  } finally {
    await cleanup();
  }
}
async function main() {
  assert(data.synthetic);
  const security = await boundaries();
  const ids = new Set<number>();
  for (const c of data.cases) {
    const actual = security.get(c.name) ?? scenario(c.name);
    assert.equal(actual, c.expected, c.name + " got " + actual);
    ids.add(c.id);
  }
  assert.equal(ids.size, 40);
  console.log(
    JSON.stringify({ coalition: { passed: ids.size, postgres: security.size, synthetic: true } }),
  );
}
main()
  .finally(close)
  .catch((error) => {
    console.error(
      error instanceof assert.AssertionError ? error.message : "Coalition evaluation failed",
    );
    process.exitCode = 1;
  });
