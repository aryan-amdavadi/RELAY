import { it, expect } from "vitest";
import { mayEdit, mayManage } from "./policy";
it("never allows a viewer to write or a manager to edit someone else's private draft", () => {
  expect(mayEdit("VIEWER", true, true)).toBe(false);
  expect(mayEdit("OWNER", false, true)).toBe(false);
  expect(mayEdit("ADMIN", false, false)).toBe(true);
  expect(mayManage("ADMIN", "OWNER")).toBe(false);
  expect(mayManage("MEMBER", "VIEWER")).toBe(false);
});
