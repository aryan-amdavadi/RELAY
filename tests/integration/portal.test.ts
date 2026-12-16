import { it, expect, afterAll } from "vitest";
import { run, fixture } from "./helpers";
import { steps, studio } from "./portal";
import { profile, onboarding } from "../../src/server/services/portal";
import { close } from "../../src/server/db";
afterAll(close);
it("resumes one private portal, rejects duplicates and personal activation", async () => {
  const a = await studio();
  expect(await run(a, profile)).toMatchObject({
    version: 9,
    step: 8,
    lifecycle: "ACTIVE_PRIVATE",
    published: null,
  });
  await expect(run(a, (c) => onboarding(c, 0, { action: "step", data: steps[0] }))).rejects.toMatchObject(
    { status: 409 },
  );
  await expect(run(await fixture(), profile)).rejects.toThrow();
});
import { metrics } from "../../src/server/services/metrics";
it("counts only stored portal activity", async () => {
  const a = await studio();
  const p = await run(a, profile);
  const { counts, rows } = await run(a, (c) => metrics(c, p!.id));
  expect(counts.active).toBe(0);
  expect(rows).toHaveLength(9);
});
