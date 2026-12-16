import { it, expect } from "vitest";
import { examples, runCase, inputs } from "../../../tests/fixtures/matching";
import { evaluate, choose, joint } from "./engine";
it.each(examples)("$id · $description", (row) => {
  const r = runCase(row.changes);
  expect(r.outcome).toBe(row.expect.outcome);
  if (["OMIT", "DENIED", "BLOCKED"].includes(r.outcome)) {
    expect(r.checks).toEqual([]);
    return;
  }
  const expected: Record<string, string | undefined> = { ...row.expect.nonPass };
  const fields = [
    "product",
    "quantity",
    "material",
    "personalization",
    "region",
    "capacity",
    "delivery",
    "budget",
  ];
  if (inputs(row.changes).b.requiresVerifiedPersonalization) fields.push("verification");
  const hard = r.checks.filter((c) => c.mandatory);
  expect(hard.map((c) => c.dimension)).toEqual(fields);
  for (const c of hard) expect(c.verdict).toBe(expected[c.dimension] ?? "PASS");
});
it("cannot merge mutually exclusive options or reject an incomplete scan", () => {
  const { b, o, c } = inputs({});
  const time = { asOf: c.asOf, timeZone: c.timeZone };
  const left = { ...evaluate(b, { ...o, maximum: 120 }, time), key: "facility A" };
  const right = { ...evaluate(b, { ...o, personalizationSupport: "NO" }, time), key: "configuration B" };
  expect(choose([left, right], true).best.outcome).toBe("CONFLICT");
  expect(choose([right, left], true)).toEqual(choose([left, right], true));
  expect(choose([left], false).best.outcome).toBe("NEEDS_CONFIRMATION");
  const line = { buyer: b, option: { ...o, pool: "shared" } };
  expect(joint([line, line], time).outcome).toBe("CONFLICT");
  expect(joint([line, { buyer: b, option: o }], time).outcome).toBe("NEEDS_CONFIRMATION");
  expect(evaluate({ ...b, preferredFinish: "other" }, { ...o, maximum: 120 }, time).outcome).toBe(
    "CONFLICT",
  );
});
import { changes } from "./changes";
it("reruns at the new ceiling without changing the confirmed boundary", () => {
  const { b, o, c } = inputs({});
  const time = { asOf: c.asOf, timeZone: c.timeZone };
  const first = evaluate(b, o, time),
    next = evaluate({ ...b, totalCeilingMinor: 4499900 }, o, time);
  expect(first.outcome).toBe("COMPATIBLE");
  expect(b.totalCeilingMinor).toBe(4500000);
  expect(next.outcome).toBe("CONFLICT");
  const lines = changes(
    { publication: 1, key: "1", reasons: first.checks.map((k) => [k.id, k.verdict, k.reason]) },
    { ...next, publication: 1, key: "1" },
  );
  expect(lines).toEqual(["budget · PASS → FAIL · over budget"]);
});
