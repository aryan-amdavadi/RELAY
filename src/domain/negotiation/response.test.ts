import { expect, it } from "vitest";
import { interpret } from "./response";
import { answer } from "./rounds";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
it("checks changed values, conflicts and expiration without authenticating the supplier", () => {
  const f = (a: object) =>
    interpret(normalize(example()), policy.parse({ allow: ["unit"] }), { unit: 27000 }, answer.parse(a));
  expect(f({ state: "changed", accepted: ["unit"], terms: { unit: 28000 } })).toMatchObject({
    binding: false,
    conflicts: ["unit"],
    guidance: "Clarify",
  });
  expect(f({ state: "conditional", until: "2025-01-01" }).guidance).toBe("Stop");
});

it("flags rejected terms within a report of assent and checks volume against declared limits", () => {
  const x = normalize(example());
  const p = policy.parse({ allow: ["unit", "quantity"], concessions: 1 });
  const read = (a: object) => interpret(x, p, { unit: 25000 }, answer.parse(a), 0, 180);
  expect(read({ state: "reported-assent", rejected: ["unit"] })).toMatchObject({
    conflicts: ["unit"],
    guidance: "Clarify",
  });
  expect(read({ state: "changed", terms: { unit: 25000, quantity: 181 } }).evaluation.fail).toContain(
    "Capacity exceeded",
  );
});
