import { expect, it } from "vitest";
import { fixture } from "./fixture";
import { find } from "./find";
it("explains empty and incomplete results and never scores unknown evidence", () => {
  const x = fixture();
  const run = () => find(x, { categories: ["supplier"] }, JSON.stringify).report;
  x.options[1].terms.capacity = null;
  const r = run();
  expect(r.rows[0].score).toBeNull();
  expect(r.rows[0].sources[0].state).toBe("declared");
  expect(r.explanation).toMatch(/missing evidence/);
  x.options.pop();
  expect(run().explanation).toMatch(/No distinct/);
});
