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
import { pool } from "../../src/server/db";
import { review, examine } from "../../src/server/services/review";
import { fixture } from "./helpers";
it("requires a nonmember grant for one claim, preserves review and revocation", async () => {
  const a = await studio(),
    b = await fixture(),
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
          expires: "2099-01-01",
        },
        new File([new Uint8Array(png)], "sample.png", { type: "image/png" }),
        key,
      ),
    );
    const verify = (user: typeof a, v = 11, decision = "INDEPENDENTLY_VERIFIED") =>
      run(user, (c) =>
        review(c, v, { id, data: { decision, reason: "Synthetic test", examined: "Yes" } }),
      );
    await expect(verify(b)).rejects.toThrow();
    for (const u of [a, b])
      await pool().query(
        "insert into review_grant(org,profile,uid,scope) select org,profile,$1,$2 from capability where id=$3",
        [u.uid, "proof:" + id, capability],
      );
    await expect(verify(a)).rejects.toThrow();
    expect(await run(b, (c) => examine(c, id))).toEqual(png);
    await verify(b);
    await verify(b, 12, "REVOKED");
    await expect(verify(b, 13)).rejects.toThrow();
    expect((await pool().query("select * from supplier_review where proof=$1", [id])).rowCount).toBe(2);
  } finally {
    await vault.discard(key).catch(() => {});
  }
});
