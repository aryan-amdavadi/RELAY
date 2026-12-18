import { expect, it } from "vitest";
import { gift, sample } from "../simulation/gift";
import { execute } from "../simulation/run";
import { diagnose } from "./diagnose";
it("identifies a missed slot, short shipment and source concentration", () => {
  expect(
    diagnose(execute(gift({ ...sample, pickupPeriodH: 96, inspectionH: 25, rejectedUnits: 1 })), 1).map(
      (x) => x.cause,
    ),
  ).toEqual(
    expect.arrayContaining(["Missed pickup", "Delivery FAIL", "Short by 1", "Single supplier exposure"]),
  );
});
