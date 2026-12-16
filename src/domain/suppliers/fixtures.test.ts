import { expect, it } from "vitest";
import { demonstration } from "../../demo/supplier-fixtures";
it("isolates fictional workflows and leaves personalization unresolved", () => {
  const a = demonstration(0, new Date()),
    c = demonstration(2, new Date());
  expect(a.gaps).toEqual(["Individual name printing"]);
  expect(c.graph.walk("claim-2", 3, 10, "DEPENDS_ON")).toHaveLength(3);
  expect(c.view.name).toContain("Fictional");
});
