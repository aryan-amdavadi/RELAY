import { expect, it } from "vitest";
import { fixture } from "./fixture";
import { distributions } from "./allocation";
it("conserves integer split quantities, lots and capacity at each breakpoint", () => {
  const x = fixture();
  x.options[0].terms.capacity = 60;
  x.options[1].terms.capacity = 90;
  const choices = () => [...distributions(x.graph.tasks[0], 150, x.options, true)];
  expect(choices().map((p) => p.map((z) => z.count))).toEqual([[60, 90]]);
  x.options[1].terms.lot = 7;
  expect(choices()).toEqual([]);
});
