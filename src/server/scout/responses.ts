import { logEvent } from "./events";
import { z } from "zod";
import { ensure, type Context } from "../services/access";
import { key, lock, snapshot } from "./core";
import { terminal } from "../../domain/scout/lifecycle";
import { inScope } from "../../domain/scout/resolution";
import { response } from "../../domain/scout/answers";
import { fingerprint } from "../intelligence/dna";
export const reply = key.extend({
  operation: z.enum(["save", "submit"]),
  request: z.uuid(),
  data: response,
});
export async function respond(c: Context, raw: unknown, now = new Date()) {
  const x = reply.parse(raw),
    r = await lock(c, x.id, "supplier"),
    save = x.operation === "save";
  if (!save) {
    const {
      rows: [old],
    } = await c.db.query(
      "select number,actor,payload from inquiry_response where inquiry=$1 and request=$2",
      [r.id, x.request],
    );
    if (old) {
      ensure(old.actor === c.uid && fingerprint(old.payload) === fingerprint(x.data), 409);
      return { number: Number(old.number) };
    }
  }
  ensure(
    x.version === r.version &&
      !terminal(r.state) &&
      r.sent === r.revision &&
      (!r.deadline || r.deadline >= now),
    409,
  );
  const { dna } = await snapshot(c, r, r.sent);
  ensure(inScope(dna.visible, x.data), 422);
  if (save) {
    await c.db.query("update inquiry set draft=$2,version=version+1 where id=$1", [r.id, x.data]);
    return { version: r.version + 1 };
  }
  const number = r.response + 1;
  const full = dna.visible.questions.every((q) =>
    x.data.answers.some(
      (a) => a.id === q.id && ["CONFIRMED_BY_SUPPLIER", "UNSUPPORTED"].includes(a.state),
    ),
  );
  await c.db.query(
    "insert into inquiry_response(inquiry,revision,actor,number,payload,request) values($1,$2,$3,$4,$5,$6)",
    [r.id, r.sent, c.uid, number, x.data, x.request],
  );
  await c.db.query(
    "update inquiry set draft=null,version=version+1,response=$2,state=$3,active=true,updated=now() where id=$1",
    [r.id, number, full ? "RESPONSE_RECEIVED" : "PARTIALLY_ANSWERED"],
  );
  await logEvent(c, r, "supplier", "RESPONSE_RECEIVED", "both", { number });
  return { number };
}
