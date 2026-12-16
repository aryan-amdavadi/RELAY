import { it, expect, afterAll } from "vitest";
import { fixture, run } from "./helpers";
import { close } from "../../src/server/db";
import { configure, policy } from "../../src/server/intelligence/policy";
import { defaults, sensitive } from "../../src/domain/intelligence/privacy";
afterAll(close);
it("separates opt in, revocation and workspace policy", async () => {
  const a = await fixture(),
    b = await fixture();
  const opt = { action: "consent", version: 0, permitted: true };
  expect(await run(a, policy)).toMatchObject({ settings: defaults, permitted: false });
  await run(a, (c) => configure(c, opt));
  await expect(run(a, (c) => configure(c, opt))).rejects.toMatchObject({ status: 409 });
  expect((await run(b, policy)).permitted).toBe(false);
  await run(a, (c) =>
    configure(c, { action: "policy", version: 0, settings: { ...defaults, tasks: ["COMPILE_INTENT"] } }),
  );
  await run(a, (c) => configure(c, { ...opt, version: 1, permitted: false }));
  expect(await run(a, policy)).toMatchObject({ version: 1, permitted: false, consentVersion: 2 });
  for (const x of ["fixture@example.test", "Aadhaar", "confidential", "account no", "API key"])
    expect(sensitive(x)).toBe(true);
});
