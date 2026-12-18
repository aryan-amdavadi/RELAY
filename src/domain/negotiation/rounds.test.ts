import { expect, it } from "vitest";
import { answer } from "./rounds";
it("only records structured buyer representations", () => {
  for (const a of [
    { state: "accepted" },
    { state: "changed" },
    { state: "ambiguous", message: "not evidence" },
    { state: "changed", terms: { unit: -1 } },
  ])
    expect(answer.safeParse(a).success).toBe(false);
  expect(answer.parse({ state: "conditional", requires: ["inspection"] }).requires).toEqual([
    "inspection",
  ]);
});
