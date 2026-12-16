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
