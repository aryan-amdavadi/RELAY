import { examine } from "@/server/services/review";
import { z } from "zod";
import { identity, trusted } from "@/server/auth";
import { ensure, workspace, Denied } from "@/server/services/access";
import { limit, vault } from "@/server/storage/vault";
import { attach, download } from "@/server/services/vault";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
};
export async function GET(req: Request) {
  try {
    const me = await identity(req.headers),
      params = new URL(req.url).searchParams;
    ensure(me);
    const data = await workspace(me, z.uuid().parse(params.get("org")), (c) =>
      params.get("review") === "1"
        ? examine(c, z.uuid().parse(params.get("id")))
        : download(c, z.uuid().parse(params.get("id"))),
    );
    return new Response(new Uint8Array(data), {
      headers: {
        ...headers,
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="evidence.png"',
      },
    });
  } catch {
    return new Response(null, { status: 403, headers });
  }
}
export async function POST(req: Request) {
  const key = crypto.randomUUID();
  let stored = false;
  try {
    const origin = req.headers.get("origin");
    ensure(origin && trusted.includes(origin) && new URL(origin).host === req.headers.get("host"));
    const me = await identity(req.headers);
    ensure(me, 401);
    const content = req.headers.get("content-type");
    ensure(req.body && content && content.startsWith("multipart/form-data;"), 422);
    let size = 0;
    const stream = req.body.pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          size += chunk.byteLength;
          ensure(size <= limit + 16384, 413);
          controller.enqueue(chunk);
        },
      }),
    );
    const form = await new Response(stream, { headers: { "Content-Type": content } }).formData();
    const { org, actor, version, file, ...fields } = Object.fromEntries(form);
    ensure(actor === me.uid && file instanceof File);
    await workspace(me, z.uuid().parse(org), async (c) => {
      await attach(c, z.coerce.number().int().parse(version), fields, file, key);
      stored = true;
    });
    return new Response(null, { status: 201, headers });
  } catch (e) {
    if (stored) await vault.discard(key).catch(() => {});
    return new Response(null, {
      status: e instanceof Denied ? e.status : e instanceof z.ZodError ? 422 : 500,
      headers,
    });
  }
}
