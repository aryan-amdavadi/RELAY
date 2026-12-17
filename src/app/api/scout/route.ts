import { z } from "zod";
import { identity, sameOrigin } from "../../../server/auth";
import { workspace, ensure, Denied } from "../../../server/services/access";
import { create, change } from "../../../server/scout/threads";
import { edit, approve } from "../../../server/scout/approval";
import { dispatch } from "../../../server/scout/dispatch";
import { respond } from "../../../server/scout/responses";
import { evaluateReply, withdraw } from "../../../server/scout/evaluate";
import { follow } from "../../../server/scout/follow";
import { inbox } from "../../../server/scout/inbox";
import { clarify, timeline } from "../../../server/scout/events";
import { view, compare } from "../../../server/scout/desk";
import { mark } from "../../../server/scout/notices";
import { settings, block } from "../../../server/scout/preferences";
import { exportRecord } from "../../../server/scout/export";
import { exportOffers, report } from "../../../server/pricing/report";
import { commercial } from "../../../server/pricing/draft";
import { reevaluate } from "../../../server/pricing/reevaluate";
const commands = {
  exportOffers,
  report,
  commercial,
  reevaluate,
  exportRecord,
  settings,
  block,
  mark,
  create,
  change,
  edit,
  approve,
  dispatch,
  respond,
  evaluateReply,
  withdraw,
  follow,
  inbox,
  clarify,
  timeline,
  view,
  compare,
};
const input = z.strictObject({
  actor: z.string().max(128),
  org: z.uuid(),
  action: z.enum(Object.keys(commands) as (keyof typeof commands)[]),
  data: z.unknown(),
});
export async function POST(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    ensure(sameOrigin(req));
    const id = await identity(req.headers);
    ensure(id, 401);
    ensure(Number(req.headers.get("content-length") ?? Infinity) <= 64000, 413);
    const x = input.parse(await req.json());
    ensure(id.uid === x.actor, 401);
    const result = await workspace<unknown>(id, x.org, (c) => commands[x.action](c, x.data)).catch(
      async (error) => {
        if (error instanceof Denied && [403, 404].includes(error.status)) {
          await workspace(id, null, (c) =>
            c.db.query("insert into audit(org,actor,kind) values($1,$2,'Inquiry permission denied')", [
              c.org,
              c.uid,
            ]),
          );
        }
        throw error;
      },
    );
    return Response.json(result ?? { ok: true }, { headers });
  } catch (e) {
    return new Response(null, {
      headers,
      status:
        e instanceof Denied ? e.status : e instanceof z.ZodError || e instanceof SyntaxError ? 422 : 503,
    });
  }
}
