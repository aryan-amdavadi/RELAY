import { expect, it } from "vitest";
import { replay } from "./replay";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
import { evaluate } from "./evaluate";
it("skips price-only replay and measures the outcome of delayed receipt", () => {
  const x = normalize(example({ arrivalWindow: ["2026-12-29", "2026-12-29"] })),
    p = policy.parse({ allow: ["shift", "unit"] });
  expect(replay(x, evaluate(x, p, { unit: 25000 }))).toBeNull();
  const r = replay(x, evaluate(x, p, { shift: 1 }));
  expect(r?.before.status).toBe("WITHIN_MODEL");
  expect(r?.after.status).toBe("CONFLICT");
});
