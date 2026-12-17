import { z } from "zod";
import { ensure, type Context } from "../services/access";
import { project } from "./project";
import { questions } from "../../domain/pricing/questions";
import { assess } from "../../domain/pricing/assess";
import { follow } from "../scout/follow";
export const reference = z.strictObject({
  brief: z.uuid(),
  id: z.uuid(),
  version: z.int().positive(),
  digest: z.string().length(64),
});
export async function commercial(c: Context, raw: unknown) {
  const x = reference.parse(raw);
  const {
    entries: [row],
  } = await project(c, { brief: x.brief, ids: [x.id] });
  ensure(row.canDraft && row.lockVersion === x.version && row.source.digest === x.digest, 409);
  const d = assess(row.input);
  ensure(!["INACTIVE", "STALE", "SCOPE_MISMATCH"].includes(d.state), 409);
  const prompts = questions(d.issues, row.visible);
  ensure(prompts.length, 422);
  const next = await follow(c, { id: x.id, version: x.version }, new Date(), prompts);
  return { id: next.id, version: next.version };
}
