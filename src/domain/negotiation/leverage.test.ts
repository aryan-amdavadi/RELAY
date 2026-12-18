import { expect, it } from "vitest";
import { normalize } from "./normalize";
import { example } from "../pricing/example";
import { policy } from "./contracts";
import { fallback } from "./fallback";
import { leverage } from "./leverage";
it("does not invent competition or volume leverage", () => {
  const x = normalize(example()),
    p = policy.parse({ allow: ["quantity"], request: { quantity: 180 } });
  expect(leverage(x, p, fallback(x, p, []))).toEqual([]);
});
