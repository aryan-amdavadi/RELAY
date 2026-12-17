import { logEvent } from "./events";
import { z } from "zod";
import { target } from "../../domain/scout/planning";
import { options } from "../../domain/scout/builder";
import { transition, canAdd } from "../../domain/scout/lifecycle";
import { ensure, type Context } from "../services/access";
import { key, lock, type Thread } from "./core";
import { live } from "./live";
import { revise } from "./approval";
export const creation = z.strictObject({
  target,
  campaign: z.string().trim().min(1).max(80).default("Supplier review"),
  settings: options.prefault({}),
});
export async function create(
  c: Context,
  raw: unknown,
  now = new Date(),
  binding?: import("../../domain/coalition/brief").Binding,
) {
  const { target: x, campaign, settings } = creation.parse(raw);
  const l = await live(c, x, now);
  const scope = [c.org, x.id, x.revision, campaign];
  const count = await c.db.query(
    "select count(*)::int n from inquiry where org=$1 and brief=$2 and number=$3 and campaign=$4",
    scope,
  );
  ensure(canAdd(count.rows[0].n), 429);
  const {
    rows: [r],
  } = await c.db.query<Thread>(
    "insert into inquiry(org,brief,number,campaign,actor,recipient,profile,publication,target,scope) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict do nothing returning *",
    [...scope, c.uid, l.recipient, l.profile, l.row.publication, x, binding?.scope ?? "whole"],
  );
  ensure(r, 409);
  return revise(c, r, l, settings, false, {}, undefined, binding);
}
export const action = key.extend({ operation: z.enum(["review", "decline", "close", "cancel"]) });
export async function change(c: Context, raw: unknown) {
  const x = action.parse(raw),
    side = ["review", "decline"].includes(x.operation) ? "supplier" : "buyer";
  const r = await lock(c, x.id, side, x.version);
  ensure(side === "buyer" || !r.deadline || r.deadline >= new Date(), 409);
  const state = transition(r.state, x.operation, r.sent);
  ensure(state, 409);
  await c.db.query("update inquiry set state=$2,version=version+1,updated=now() where id=$1", [
    x.id,
    state,
  ]);
  await logEvent(c, r.sent ? { ...r, revision: r.sent } : r, side, state, r.sent ? "both" : "buyer");
  return { state, version: r.version + 1 };
}
