import { it, expect } from "vitest";
import { compile, validatedDraft } from "./compiler";
it("grounds quantities, limitations and inferred mappings in source spans", () => {
  const d = compile(
    "We manufacture rigid gift boxes and folding cartons. Minimum order is १०० pieces. We can make around 500 boxes per day. Digital printing and foil stamping are available. We do not provide individual name printing.",
  );
  expect(d.fields).toMatchObject({
    min: "100",
    unit: "pieces",
    capacity: "around 500 boxes per day",
    exclusions: "individual name printing",
  });
  expect(d.processes).toContain("folding-carton-manufacturing");
  for (const f of d.facts) expect(d.source.slice(f.start, f.end)).toBe(f.text);
});
it("rejects ungrounded provider additions and negated capabilities", async () => {
  expect(compile("No digital printing").suggestion).toBeUndefined();
  await expect(validatedDraft({ suggest: async () => ({ verified: true }) }, "boxes")).rejects.toThrow();
});
