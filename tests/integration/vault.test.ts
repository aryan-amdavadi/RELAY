import { it, expect, afterAll } from "vitest";
import { vault, validatePNG, limit } from "../../src/server/storage/vault";
import { attach, download } from "../../src/server/services/vault";
import { saveClaim } from "../../src/server/services/claims";
import { close } from "../../src/server/db";
import { run } from "./helpers";
import { studio } from "./portal";
afterAll(close);
export const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
it("rejects traversal, executables, malformed signatures, trailing bytes and oversize", async () => {
  await expect(vault.read("../bad")).rejects.toThrow();
  for (const name of ["../bad.png", "bad.exe", "bad.js.png"])
    expect(() => validatePNG(name, "image/png", png)).toThrow();
  for (const data of [
    Buffer.from("MZ"),
    Buffer.alloc(limit + 1),
    Buffer.concat([png, Buffer.from("html")]),
  ])
    expect(() => validatePNG("x.png", "image/png", data)).toThrow();
});
it("downloads only from the owning portal", async () => {
  const a = await studio(),
    b = await studio(),
    key = crypto.randomUUID();
  const capability = await run(a, (c) => saveClaim(c, 9, { data: { name: "Test", unit: "pieces" } }));
  try {
    const id = await run(a, (c) =>
      attach(
        c,
        10,
        {
          capability,
          type: "Product sample",
          description: "Synthetic",
          source: "Test",
          scope: "Colour",
          observed: "2020-01-01",
          expires: "2030-01-01",
        },
        new File([new Uint8Array(png)], "sample.png", { type: "image/png" }),
        key,
      ),
    );
    expect(await run(a, (c) => download(c, id))).toEqual(png);
    await expect(run(b, (c) => download(c, id))).rejects.toThrow();
  } finally {
    await vault.discard(key).catch(() => {});
  }
});
