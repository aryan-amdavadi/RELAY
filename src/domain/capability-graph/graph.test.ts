import { it, expect } from "vitest";
import { Graph } from "./graph";
it("validates node identity, relationship types and duplicates", () => {
  const g = new Graph("a");
  const a = { org: "a", id: "1", type: "SUPPLIER", name: "Test" } as const;
  g.add(a);
  expect(() => g.add({ ...a, id: "2", org: "b" })).toThrow();
  g.add({ ...a, id: "2", type: "CAPABILITY" });
  g.link("1", "PROVIDES", "2");
  for (const bad of [
    () => g.link("1", "PROVIDES", "2"),
    () => g.link("1", "USES", "2"),
    () => g.link("2", "DEPENDS_ON", "2"),
    () => g.link("1", "OWNS", "3"),
  ])
    expect(bad).toThrow();
});
it("bounds expansion and only prohibits mandatory dependency cycles", () => {
  const g = new Graph("a");
  for (let i = 0; i < 250; i++) {
    g.add({ id: String(i), org: "a", type: "CAPABILITY", name: "A" });
    if (i) g.link(String(i - 1), "DEPENDS_ON", String(i));
  }
  expect(g.walk("0", 500)).toHaveLength(7);
  expect(g.walk("0", 5, 2)).toHaveLength(2);
  expect(() => g.link("249", "DEPENDS_ON", "0")).toThrow();
  g.link("249", "CAN_PRECEDE", "0");
});
