import { expect, it } from "vitest";
import { zone } from "./zone";
it("never infers a supplier floor from a price", () => {
  expect(zone(100).outcome).toBe("INSUFFICIENT");
  expect(zone(100, { amount: 90, basis: "hypothetical" }).outcome).toBe("HYPOTHETICAL");
  expect(zone(100, { amount: 101, basis: "confirmed" }).outcome).toBe("NONE");
});
