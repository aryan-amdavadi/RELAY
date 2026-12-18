import { expect, it } from "vitest";
import { adjust } from "./logistics";
import { gift, sample } from "../simulation/gift";
import { execute } from "../simulation/run";
it("replays explicit replacement departures while retaining demand", () => {
  const m = gift({ ...sample, pickupPeriodH: 96, inspectionH: 25 });
  expect(execute(m).status).toBe("CONFLICT");
  adjust(
    m,
    "deliver",
    {
      schema: 1,
      from: "deliver",
      to: "later",
      process: "Transport",
      attributes: {},
      approval: false,
      kind: "transport",
      departures: [194],
      duration: 2,
      extra: 100,
      validThrough: "2026-12-18",
    },
    "2026-12-17",
  );
  expect(execute(m)).toMatchObject({ arrivalH: 242, usable: 150, costBoundsPaise: [4200100, 4200100] });
});
