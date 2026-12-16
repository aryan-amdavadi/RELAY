import { it, expect } from "vitest";
import { eligible, policy, purposeAllowed } from "./planning";
import { inputs } from "../../../tests/fixtures/matching";
const { b, c } = inputs({});
it("requires active participation, scope and a legitimate clarification", () => {
  const accepts = (p: unknown) => eligible(policy.parse(p), b, "Packaging", c.asOf);
  expect(accepts({})).toBe(false);
  expect(accepts({ enabled: true, regions: ["Ahmedabad"] })).toBe(true);
  expect(accepts({ enabled: true, pause: "2026-12-16" })).toBe(false);
  expect(accepts({ enabled: true, max: 120, unit: b.unit })).toBe(false);
  expect(purposeAllowed("REQUEST_FOR_QUOTATION", "CONFLICT", 2)).toBe(false);
  expect(purposeAllowed("CAPABILITY_CLARIFICATION", "CONFLICT", 0)).toBe(false);
});
import { coverage } from "./questions";
import { check } from "../matching/contracts";
it("keeps production distinct from arrival and exposes deferred questions", () => {
  const rows = ["budget", "personalization", "production", "delivery"].map((x) =>
    check(x, x, "?", "UNKNOWN", "OPEN"),
  );
  const plan = coverage(
    b,
    [...rows, { ...rows[0], id: "duplicate" }, check("material", "board", "board", "PASS", "YES")],
    "s",
  );
  expect(plan.covered).toBe(5);
  expect(plan.asks.map((x) => x.category)).toEqual([
    "personalization",
    "budget",
    "delivery",
    "production",
  ]);
  expect(coverage(b, rows, "s", 1).matrix.filter((x) => x.status === "DEFERRED_LIMIT")).toHaveLength(3);
});
import { identity, options, build } from "./builder";
import { fingerprint } from "../../server/intelligence/dna";
const identityData = identity.parse({
  id: crypto.randomUUID(),
  revision: 1,
  org: crypto.randomUUID(),
  target: {
    id: crypto.randomUUID(),
    version: 3,
    revision: 2,
    run: crypto.randomUUID(),
    state: "a".repeat(64),
    ref: "b".repeat(64),
  },
  publication: 2,
  recipient: crypto.randomUUID(),
  approval: crypto.randomUUID(),
  created: new Date(c.asOf).toISOString(),
});
const price = check("budget", "₹45,000", "?", "UNKNOWN", "PRICE_MISSING");
const plan = build(identityData, options.parse({}), b, [price], "NEEDS_CONFIRMATION");
it("binds canonical content to the actual revision and recipient", () => {
  expect(fingerprint(plan)).toEqual(fingerprint(JSON.parse(JSON.stringify(plan))));
  expect(fingerprint(plan)).not.toBe(fingerprint({ ...plan, recipient: crypto.randomUUID() }));
  expect(options.safeParse({ quantity: 1 }).success).toBe(false);
});
import { preview } from "./disclosure";
it("does not forward hidden values through prompts or metadata", () => {
  const v = preview(plan, b, [price], "Synthetic");
  const json = JSON.stringify(v);
  for (const token of ["4500000", "45,000", b.destination, b.arriveBy!, plan.org, plan.target.state])
    expect(json).not.toContain(token);
  expect(
    preview({ ...plan, settings: { ...plan.settings, budget: true } }, b, [], "A").fields.budgetMinor,
  ).toBe(4500000);
});
import { transition, canAdd } from "./lifecycle";
it("bounds campaigns and prevents reopening terminal states", () => {
  expect(canAdd(4)).toBe(true);
  expect(canAdd(5)).toBe(false);
  expect(transition("DRAFT", "review", 0)).toBeNull();
  expect(transition("CLOSED", "review", 1)).toBeNull();
  expect(transition("DISPATCHED", "review", 1)).toBe("UNDER_REVIEW");
});
import { arithmetic, quote } from "./quote";
const today = "2026-12-16";
const offer = quote.parse({
  line: b.product,
  quantity: b.quantity,
  unit: b.unit,
  currency: "INR",
  unitPrice: 30000,
  base: 4500000,
  tax: 0,
  shipping: 0,
  other: 0,
  customization: 0,
  setup: 0,
  packaging: 0,
  total: 4500000,
  taxIncluded: "YES",
  shippingIncluded: "YES",
  validUntil: today,
});
it("requires all charges and validity without correcting submitted amounts", () => {
  expect(arithmetic(offer, today).complete).toBe(true);
  for (const charge of ["tax", "shipping", "other"])
    expect(arithmetic({ ...offer, [charge]: null }, today).complete).toBe(false);
  expect(arithmetic({ ...offer, total: 1 }, today).issues.length).toBeGreaterThan(0);
  expect(arithmetic(offer, "2026-12-17").expired).toBe(true);
  expect(quote.safeParse({ ...offer, total: 2.5 }).success).toBe(false);
});
import { response } from "./answers";
import { resolution, inScope } from "./resolution";
const visible = preview(plan, b, [price], "A");
const complete = response.parse({
  answers: [{ id: "budget", state: "CONFIRMED_BY_SUPPLIER", value: "4500000" }],
  quote: offer,
});
it("scopes evidence to the question, unit, currency and validity", () => {
  expect(resolution(visible, complete, today).unresolved).toEqual([]);
  expect(resolution(visible, complete, "2026-12-17").unresolved).toEqual(["budget"]);
  expect(inScope(visible, { ...complete, quote: { ...offer, currency: "USD" } })).toBe(false);
  expect(inScope(visible, { ...complete, answers: [{ ...complete.answers[0], id: "other" }] })).toBe(
    false,
  );
  const answer = {
    ...complete.answers[0],
    state: "CONDITIONAL" as const,
    condition: "After artwork approval",
  };
  expect(resolution(visible, { ...complete, answers: [answer] }, today).claims[0]).toMatchObject({
    resolved: false,
    original: { condition: answer.condition },
  });
});
import { contradictions } from "./contradictions";
it("flags incompatible claims, changed totals and inconsistent delivery timing", () => {
  const q = { ...offer, production: 10, transit: 3, latest: "2026-12-18", total: 10 };
  const issues = contradictions(
    { ...complete, quote: q },
    [{ ...price, verdict: "FAIL" }],
    complete,
    c.asOf,
    150,
  );
  expect(issues.map((x) => x.id)).toContain("delivery");
  expect(issues.some((x) => x.why.includes("Published"))).toBe(true);
  expect(issues.some((x) => x.why.includes("previous"))).toBe(true);
});
import { recheck } from "./recheck";
it("uses scoped paise and never overwrites a confirmed buyer limit", () => {
  const t = { asOf: c.asOf, timeZone: c.timeZone };
  const before = JSON.stringify(b);
  expect(recheck(b, [price], visible, complete, t, c.asOf).after).toBe("COMPATIBLE");
  expect(recheck({ ...b, totalCeilingMinor: 4499900 }, [price], visible, complete, t, c.asOf).after).toBe(
    "CONFLICT",
  );
  expect(
    recheck(b, [price], visible, complete, { ...t, asOf: "2026-12-20T00:00:00Z" }, c.asOf).after,
  ).toBe("NEEDS_CONFIRMATION");
  expect(JSON.stringify(b)).toBe(before);
});
it("never converts a supplier assertion into independent verification", () => {
  const verification = check("verification", "Current", "Unknown", "UNKNOWN", "PROOF_UNRESOLVED");
  const p = build(identityData, options.parse({}), b, [verification], "NEEDS_CONFIRMATION");
  const r = response.parse({
    answers: [{ id: "verification", value: "verified", state: "CONFIRMED_BY_SUPPLIER" }],
  });
  expect(resolution(preview(p, b, [verification], "Synthetic"), r, today).unresolved).toEqual([
    "verification",
  ]);
});
