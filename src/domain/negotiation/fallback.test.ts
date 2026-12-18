import { expect, it } from "vitest";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
import { fallback } from "./fallback";
it("separates a cheaper eligible fallback from an unknown or expired one", () => {
  const x = normalize(example()),
    p = policy.parse({});
  const b = (patch: object) => fallback(x, p, [normalize(example({ unitMinor: 20000, ...patch }))]);
  expect(b({}).stronger).toBe(true);
  expect(b({ availability: "UNKNOWN" }).best?.kind).toBe("Retain");
  expect(b({ now: "2030-01-01T00:00:00Z" }).stronger).toBe(false);
});
