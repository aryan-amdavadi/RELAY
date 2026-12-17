import assert from "node:assert/strict";
import { z } from "zod";
import dataset from "../tests/fixtures/offer-cases.json";
import { example } from "../src/domain/pricing/example";
import { assess } from "../src/domain/pricing/assess";
import { compare } from "../src/domain/pricing/compare";
import { questions } from "../src/domain/pricing/questions";
import { access } from "../src/domain/pricing/contracts";
import { held } from "../tests/fixtures/offer-holdout";

let requests = 0;
globalThis.fetch = async () => {
  requests++;
  throw Error("offline");
};
const n = z.int(),
  pair = z.tuple([n, n.nullable()]),
  date = z.iso.datetime({ offset: true });
const extra = z.strictObject({
  key: z.string(),
  amount: z.union([n, pair]).nullable(),
  disposition: z.enum(["EXTRA", "INCLUDED", "WAIVED", "OPTIONAL", "DISCOUNT"]),
  perPiece: z.boolean().optional(),
  selected: z.boolean().optional(),
});
const input = z.strictObject({
  now: date,
  validFrom: date,
  validUntil: date,
  access: z.boolean(),
  visible: z.boolean(),
  withdrawn: z.boolean(),
  superseded: z.boolean(),
  sameRevision: z.boolean(),
  scopeMatches: z.boolean(),
  buyerQuantity: n,
  quoteQuantity: n,
  buyerCurrency: z.string(),
  currency: z.string(),
  budgetMinor: n,
  budgetOperator: z.enum(["LT", "LTE"]),
  unitMinor: n,
  extras: z.array(extra),
  rateBps: n.nullable(),
  statedTotalMinor: n.nullable(),
  technical: z.enum(["PASS", "FAIL", "UNKNOWN"]),
  arrivalBy: z.iso.date(),
  arrivalWindow: z.tuple([z.iso.date(), z.iso.date()]).nullable(),
  openCondition: z.boolean(),
});
const row = z.strictObject({
  id: z.string(),
  name: z.string(),
  overrides: input.partial(),
  expect: z.strictObject({
    state: z.string(),
    budget: z.string(),
    eligible: z.boolean(),
    reason: z.string(),
    lower: n.optional(),
    upper: n.nullable().optional(),
  }),
});
const group = z.strictObject({
  id: z.string(),
  name: z.string(),
  candidates: z.array(z.string()),
  expectPriceGroups: z.array(z.array(z.string())),
});
const data = z
  .strictObject({
    schema: z.literal("relay.phase08.offer-cases.v1"),
    data: z.string(),
    adapter: z.array(z.string()),
    base: input,
    cases: z.array(row).length(52),
    comparisons: z.array(group).length(8),
  })
  .parse(dataset);
function adapt(value: z.infer<typeof input>) {
  const { validFrom, validUntil, extras, rateBps, ...patch } = value;
  const fees: unknown[] = extras.map(({ perPiece, key, amount, disposition }) => ({
    key,
    amount,
    disposition,
    basis: perPiece ? "PIECE" : "ORDER",
  }));
  if (rateBps !== null)
    fees.push({
      key: "synthetic fee",
      amount: null,
      disposition: "EXTRA",
      taxBase: "PRODUCT",
      rateBps,
      rounding: "HALF_UP",
    });
  const x = example(
    { ...patch, selected: extras.filter((e) => e.selected).map((e) => e.key) },
    { start: validFrom, end: validUntil, extras: [] },
  );
  return { ...x, terms: { ...x.terms, extras: fees } } as typeof x;
}
const offers = new Map<string, ReturnType<typeof adapt>>();
let ties = 0,
  unknown = 0,
  exact = 0,
  bounds = 0,
  hidden = 0,
  excluded = 0;
for (const { id, overrides, expect: e } of data.cases) {
  const value = input.parse({ ...data.base, ...overrides });
  assert(!offers.has(id));
  const x = adapt(value);
  offers.set(id, x);
  const actual = assess(x);
  assert.equal(actual.state, e.state, id);
  assert.equal(actual.budget, e.budget, id);
  assert.equal(actual.eligible, e.eligible, id);
  assert.equal(actual.lower, e.lower, id);
  assert.equal(actual.upper, e.upper, id);
  if (!e.eligible) excluded++;
  if (e.budget === "UNKNOWN") unknown++;
  if (e.state === "EXACT") exact++;
  else if (e.lower !== undefined) bounds++;
  const withheld = access(value);
  if (withheld) {
    hidden++;
    assert.equal(e.reason, withheld === "DENY" ? "NO_ACCESS" : "NOT_VISIBLE");
    assert.deepEqual(actual.reasons, []);
    assert.deepEqual(actual.issues, []);
    assert(!actual.cost);
  } else assert(actual.reasons.includes(e.reason), id + " missing " + e.reason);
}
for (const g of data.comparisons) {
  ties += g.expectPriceGroups.filter((t) => t.length > 1).length;
  const result = compare(g.candidates.map((id) => ({ id, input: offers.get(id)! })));
  assert.deepEqual(
    result.groups.flatMap((o) => o.tiers.map((t) => t.ids)),
    g.expectPriceGroups,
    g.id,
  );
}
let correct = 0,
  exactHeld = 0,
  boundsHeld = 0,
  issueHits = 0,
  expectedIssues = 0,
  reportedIssues = 0,
  no = 0,
  open = 0,
  asked = 0;
for (const h of held) {
  const x = example(h.patch, h.terms),
    a = assess(x);
  assert.equal(a.eligible, h.eligible, h.name);
  assert.equal(a.lower, h.low, h.name);
  assert.equal(a.upper, h.high, h.name);
  if (h.low !== undefined && h.low === h.high) exactHeld++;
  else if (h.low !== undefined) boundsHeld++;
  if (!h.eligible) no++;
  const codes = [...new Set(a.issues.map((i) => i.code))].sort();
  assert.deepEqual(codes, [...h.codes].sort(), h.name);
  issueHits += codes.filter((c) => h.codes.includes(c)).length;
  reportedIssues += codes.length;
  expectedIssues += h.codes.length;
  if (a.state === "OPEN") open++;
  for (const i of a.issues) {
    const qs = questions([i], {
      fields: { quantity: 150, unit: "boxes", destinations: ["Ahmedabad"] },
    } as Parameters<typeof questions>[1]);
    assert.equal(qs.length, 1);
    assert(!/45000|43500|ceiling|competitor|budget|straddles/i.test(qs[0].prompt));
    asked++;
  }
  correct++;
}
const order = held.map((h, i) => ({ id: String(i), input: example(h.patch, h.terms) }));
assert.deepEqual(
  compare(order).groups.map((g) => g.tiers.map((t) => t.ids)),
  [[["1"], ["0"]]],
);
assert.equal(requests, 0);
console.log(
  JSON.stringify({
    offerMetrics: {
      supplied: data.cases.length,
      exact,
      bounds,
      excluded,
      hidden,
      ties,
      unknown,
      groups: data.comparisons.length,
      held: correct,
      exactHeld,
      boundsHeld,
      issueHits,
      expectedIssues,
      reportedIssues,
      ineligibleHeld: no,
      open,
      asked,
      requests,
    },
  }),
);
