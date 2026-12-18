import { expect, it } from "vitest";
import { technical } from "./process";
import { verdict } from "./constraints";
import { fixture } from "./fixture";
it("rejects a failed tolerance despite an otherwise verified substitution", () => {
  const x = fixture(),
    p = x.parts[0];
  expect(
    verdict(
      technical(
        p,
        {
          schema: 1,
          kind: "process",
          from: p.candidate.process,
          to: "fold",
          validThrough: x.day,
          process: p.candidate.process,
          attributes: { tolerance: false },
          extra: null,
          approval: true,
        },
        x.day,
        true,
      ),
    ),
  ).toBe("REJECTED");
});
