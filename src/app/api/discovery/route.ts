import { z } from "zod";
import { identity, sameOrigin } from "@/server/auth";
import { Denied, ensure, workspace } from "@/server/services/access";
import { discovery } from "@/server/discovery/service";

const request = z.strictObject({ org: z.uuid(), actor: z.string().max(128), data: z.unknown() });
const headers = { "Cache-Control": "private, no-store" };

export async function POST(req: Request) {
  try {
    ensure(sameOrigin(req));
    const me = await identity(req.headers);
    ensure(me, 401);
    ensure(Number(req.headers.get("content-length") ?? Infinity) <= 64_000, 413);
    const input = request.parse(await req.json());
    ensure(me.uid === input.actor, 401);
    const body = await workspace(me, input.org, async (context) => {
      const result = await discovery(context, input.data, () => req.signal.aborted);
      const serialized = JSON.stringify(result);
      ensure(Buffer.byteLength(serialized) <= 1_500_000 && !req.signal.aborted, 413);
      return serialized;
    });
    return new Response(body, { headers: { ...headers, "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(null, {
      headers,
      status: error instanceof Denied ? error.status : error instanceof z.ZodError || error instanceof SyntaxError ? 422 : 503,
    });
  }
}
