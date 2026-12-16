import { it, expect } from "vitest";
import { complete, transition } from "./profile";
it("never activates straight into publication", () => {
  expect(transition("DRAFT", "publish")).toBeNull();
  expect(transition("SUSPENDED", "activate")).toBeNull();
  expect(transition("DRAFT", "activate")).toBe("ACTIVE_PRIVATE");
  expect(complete({})).toBeLessThan(100);
});
