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
