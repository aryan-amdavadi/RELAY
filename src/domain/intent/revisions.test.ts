import { it, expect } from "vitest";
import { ProviderRegistry } from "../../server/intelligence/provider";
import { example, quotes } from "../../demo/gift-boxes";
import { draftSchema } from "../requirements";
import { evaluateOffer } from "../evaluate";
import { compile } from "./compiler";
import { begin, revise, difference } from "./versioning";
import { toRequirement } from "./requirement-adapter";

const now = "2026-12-16T12:00:00.000Z";
const input = { id: "test", now, text: "150 boxes in Ahmedabad under ₹45000 within 12 days" };
it("records overrides, confirms, edits and restores without losing history", () => {
  const initial = compile(input);
  expect(initial.ready).toBe(true);
  expect(() => toRequirement(initial)).toThrow();
  const first = begin(initial);
  const changed = revise(first, { type: "correct", field: "budget", value: "Up to ₹41000" }, now);
  const confirmed = revise(changed, { type: "confirm" }, now);
  const { requirement } = toRequirement(confirmed[2].snapshot);
  expect(requirement).toMatchObject({ budgetPaise: 4100000, days: 12, operator: "up to" });
  expect(initial.fields.budget.method).toBe("explicit");
  expect(changed[1].snapshot.fields.budget.method).toBe("user-corrected");
  expect(changed[1].snapshot.fields.budget.facts[0].evidence).toEqual([]);
  const edited = revise(confirmed, { type: "edit" }, now);
  const history = revise(edited, { type: "restore", from: 1 }, now);
  expect(history).toHaveLength(5);
  expect(history[4].snapshot.confirmed).toBe(false);
  expect(difference(history[4].snapshot, history[2].snapshot)).toEqual(["budget"]);
  expect(history[2].snapshot.confirmed).toBe(true);
});
it("allows deferral without fabricating an answer or bypassing blockers", () => {
  const first = begin(compile({ ...input, text: input.text + ", minimum ₹50000" }));
  expect(() => revise(first, { type: "confirm" }, now)).toThrow();
  const next = revise(first, { type: "defer", field: "budget" }, now);
  expect(next[1].snapshot.questions.some((q) => q.field === "budget")).toBe(false);
  expect(next[1].snapshot.ready).toBe(false);
  const resolved = revise(next, { type: "answer", field: "budget", value: "Under ₹60000" }, now);
  expect(resolved[2].snapshot.ready).toBe(true);
});
it("preserves approximate preferences outside the Phase 01 projection", () => {
  const r = compile({ ...input, text: input.text.replace("under", "around") });
  expect(toRequirement(revise(begin(r), { type: "confirm" }, now)[1].snapshot).requirement).toBeNull();
});
it("blocks feasibility for additional unverified requirements", () => {
  const req = { ...draftSchema.parse(example), unchecked: ["no plastic"] };
  expect(evaluateOffer(req, quotes[0]).verdict).toBe("NEEDS_CONFIRMATION");
  expect(evaluateOffer(req, quotes[1]).verdict).toBe("INCOMPATIBLE");
});
it("rejects malformed, self-confirmed and altered provider output", async () => {
  const registry = new ProviderRegistry();
  const result = await registry.compile(input);
  expect(result).toEqual(compile(input));
  for (const [i, bad] of [
    {},
    { ...result, extra: true },
    { ...result, confirmed: true },
    { ...result, constraints: [] },
  ].entries()) {
    registry.register(String(i), {
      async compile() {
        return bad;
      },
    });
    await expect(registry.compile(input, String(i))).rejects.toThrow();
  }
});
