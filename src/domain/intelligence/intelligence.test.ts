import { expect, it } from "vitest";
import { request, response, tasks, vector } from "./contracts";
const input = { version: 1, task: "COMPILE_INTENT", source: "150 boxes" } as const;
const quantity = { field: "quantity", value: "150", quote: "150 boxes", start: 0, end: 9 } as const;
const output = { version: 1, claims: [quantity] } as const;
it("isolates fields, versions and vector contracts", () => {
  for (const task of tasks) expect(request.safeParse({ ...input, task }).success).toBe(true);
  expect(request.safeParse({ ...input, email: "private" }).success).toBe(false);
  expect(response(input.task).parse(output)).toEqual(output);
  expect(response("COMPILE_CAPABILITY").safeParse(output).success).toBe(false);
  expect(vector.safeParse({ version: 1, values: [1, Infinity] }).success).toBe(false);
});
import { gateway, type IntelligenceProvider } from "../../server/intelligence/gateway";
const fake: IntelligenceProvider = {
  kind: "fixture",
  name: "Synthetic",
  model: "v1",
  generate: async () => ({ data: output }),
};
it("bounds the gateway and never returns provider exceptions", async () => {
  expect(await gateway(input, fake)).toMatchObject({ ok: true, data: output });
  expect(await gateway(input, { ...fake, kind: "external" })).toMatchObject({ error: "DENIED" });
  expect(await gateway({}, fake)).toMatchObject({ error: "INVALID_INPUT" });
  expect(
    await gateway(input, { ...fake, generate: async () => ({ data: { ...output, confirm: true } }) }),
  ).toMatchObject({ error: "INVALID_OUTPUT" });
  expect(
    await gateway(input, {
      ...fake,
      generate: async () => {
        throw Error("sensitive");
      },
    }),
  ).toMatchObject({ error: "UNAVAILABLE" });
  expect(
    await gateway(input, { ...fake, generate: () => new Promise(() => {}) }, { timeout: 5 }),
  ).toMatchObject({ error: "TIMEOUT" });
  expect(await gateway(input, fake, { signal: AbortSignal.abort() })).toMatchObject({
    error: "CANCELLED",
  });
});
