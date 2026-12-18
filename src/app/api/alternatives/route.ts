import { z } from "zod";
import { identity, sameOrigin } from "@/server/auth";
import { Denied, ensure, workspace } from "@/server/services/access";
import { alternatives } from "@/server/alternatives/service";
const request = z.strictObject({ org: z.uuid(), actor: z.string().max(128), data: z.unknown() });
export async function POST(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    ensure(sameOrigin(req));
    const me = await identity(req.headers);
    ensure(me, 401);
    ensure(Number(req.headers.get("content-length") ?? Infinity) <= 32000, 413);
    const x = request.parse(await req.json());
    ensure(me.uid === x.actor, 401);
    const result = await workspace(me, x.org, async (c) => {
      const report = await alternatives(c, x.data, () => req.signal.aborted);
      const body = JSON.stringify(report);
      ensure(Buffer.byteLength(body) <= 1500000 && !req.signal.aborted, 413);
      return body;
    });
    return new Response(result, { headers: { ...headers, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(null, {
      headers,
      status:
        e instanceof Denied ? e.status : e instanceof z.ZodError || e instanceof SyntaxError ? 422 : 503,
    });
  }
}
