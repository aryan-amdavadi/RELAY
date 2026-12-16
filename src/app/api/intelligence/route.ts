import { z } from "zod";
import { identity, sameOrigin } from "../../../server/auth";
import { ensure, Denied } from "../../../server/services/access";
import { analyze } from "../../../server/intelligence/analyze";
export async function POST(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    ensure(sameOrigin(req));
    const id = await identity(req.headers);
    ensure(id, 401);
    ensure(Number(req.headers.get("content-length") ?? Infinity) <= 32000, 413);
    const result = await analyze(id, await req.json(), req.signal);
    return Response.json(result, { headers });
  } catch (e) {
    return new Response(null, {
      headers,
      status: e instanceof Denied ? e.status : e instanceof z.ZodError ? 422 : 503,
    });
  }
}
