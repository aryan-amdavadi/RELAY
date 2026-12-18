import { expect, it } from "vitest";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { prices } from "./prices";
it("excludes dissimilar products and reports rounded unit dispersion", () => {
  const x = normalize(example());
  expect(
    prices(x, [normalize(example({ product: "other" })), x, normalize(example({ unitMinor: 28000 }))]),
  ).toMatchObject({ n: 2, range: [28000, 29000], spread: 1000, incompatible: 1 });
});
