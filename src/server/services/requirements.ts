import "server-only";
import { intentDNA } from "../intelligence/dna";
import { z } from "zod";
import { compile } from "../../domain/intent/compiler";
import { sourceSchema, intentSchema, type Intent } from "../../domain/intent/schemas";
import { begin, revise, difference } from "../../domain/intent/versioning";
import { keys } from "../../domain/procurement/categories";
import { type Context, event, ensure, Denied } from "./access";
import { resource, scope, visible, requireWriter } from "./authorization";

const target = { id: z.uuid(), version: z.int().positive() };
const input = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("restore"), ...target, from: z.int().positive() }),
  z.strictObject({
    type: z.literal("create"),
    text: sourceSchema,
    request: z.uuid(),
    private: z.boolean(),
  }),
  z.strictObject({ type: z.literal("duplicate"), id: z.uuid(), request: z.uuid() }),
  z.strictObject({ type: z.enum(["archive", "unarchive", "delete", "confirm", "edit"]), ...target }),
  z.strictObject({ type: z.literal("save"), ...target, text: sourceSchema }),
  z.strictObject({
    type: z.enum(["answer", "correct"]),
    ...target,
    field: z.enum(keys),
    value: z.string().trim().min(1).max(300),
  }),
  z.strictObject({
    type: z.literal("defer"),
    ...target,
    field: z.enum(keys),
    reason: z.enum(["Unknown", "Not applicable", "Decide later"]).optional(),
  }),
]);
function parse(text: string, id: string, now: string) {
  try {
    return compile({ text, id, now });
  } catch {
    throw new Denied(422);
  }
}
export async function detail(c: Context, id: string) {
  const r = await resource(c, id);
  const raw = await c.db.query("select body from draft where org=$1 and brief=$2", [c.org, id]);
  const snapshot = await c.db.query(
    "select snapshot from revision where org=$1 and brief=$2 and number=$3",
    [c.org, id, r.revision],
  );
  const intent = r.revision ? intentSchema.parse(snapshot.rows[0].snapshot) : null;
  return { record: r, text: raw.rows[0]?.body ?? intent?.original ?? "", intent };
}
async function create(c: Context, text: string, request: string, privateOnly: boolean) {
  requireWriter(c);
  const id = crypto.randomUUID();
  const prior = await c.db.query(
    "select id from requirement where org=$1 and creator=$2 and request=$3",
    [...scope(c), request],
  );
  if (prior.rowCount) return prior.rows[0].id as string;
  await c.db.query(
    `insert into requirement(org,creator,id,title,private,category,quantity,request) values($1,$2,$3,$4,$5,'','',$6)`,
    [...scope(c), id, Array.from(text.trim()).slice(0, 80).join(""), c.personal || privateOnly, request],
  );
  await c.db.query("insert into draft(org,brief,body) values($1,$2,$3)", [c.org, id, text]);
  await event(c, "Requirement created", id);
  return id;
}
function summary(intent: Intent) {
  const f = intent.fields;
  const price = f.budget.facts[0];
  const total =
    f.budget.facts.length === 1 && price.money?.basis === "total" && ["<", "<="].includes(price.operator)
      ? price.money.paise
      : null;
  return [
    f.product.value || Array.from(intent.original).slice(0, 80).join(""),
    f.category.value,
    f.quantity.value,
    total,
    f.deadline.facts[0]?.date ?? null,
  ];
}
export async function write(c: Context, raw: unknown) {
  const a = input.parse(raw);
  if (a.type === "create") return create(c, a.text, a.request, a.private);
  if (a.type === "duplicate") {
    const { text } = await detail(c, a.id);
    return create(c, text, a.request, true);
  }
  const r = await resource(c, a.id, a.version);
  if (a.type === "delete") {
    ensure(r.status === "DRAFT" && !r.revision && r.creator === c.uid);
    await c.db.query("delete from requirement where org=$1 and id=$2", [c.org, r.id]);
    await event(c, "Draft deleted", r.id);
    return r.id as string;
  }
  if (a.type === "archive" || a.type === "unarchive") {
    ensure((r.status === "ARCHIVED") === (a.type === "unarchive"), 409);
    await c.db.query(
      `update requirement set status=$3,prior=$4,version=version+1,"updatedAt"=now() where org=$1 and id=$2`,
      [c.org, r.id, a.type === "archive" ? "ARCHIVED" : r.prior, a.type === "archive" ? r.status : null],
    );
    await event(c, a.type === "archive" ? "Requirement archived" : "Archive restored", r.id);
    return r.id as string;
  }
  ensure(r.status !== "ARCHIVED", 409);
  const { intent: before, text } = await detail(c, r.id);
  const now = new Date().toISOString();
  let next: Intent;
  if (a.type === "restore") {
    const previous = await version(c, r.id, a.from);
    next = compile(
      { id: r.id, text: previous.original, now: previous.created },
      previous.corrections,
      previous.deferred,
    );
  } else if (a.type === "save") {
    next =
      before && a.text === before.original
        ? compile({ id: r.id, text: a.text, now: before.created }, before.corrections, before.deferred)
        : parse(a.text, r.id, now);
  } else {
    ensure(before && r.status !== "DRAFT" && before.original === text, 409);
    ensure(a.type !== "confirm" || !before.confirmed, 409);
    try {
      next = revise(begin(before), a as Parameters<typeof revise>[1], now).at(-1)!.snapshot;
    } catch {
      throw new Denied(422);
    }
  }
  next.revision = r.revision + 1;
  next.updated = now;
  const status = next.confirmed ? "CONFIRMED" : next.ready ? "READY_FOR_REVIEW" : "NEEDS_CLARIFICATION";
  const changed = before ? difference(before, next) : keys.filter((k) => next.fields[k].value);
  await c.db.query(
    `insert into revision(org,brief,number,actor,snapshot,origin,changed,restored,dna) values($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      c.org,
      r.id,
      next.revision,
      c.uid,
      intentSchema.parse(next),
      a.type === "defer" && a.reason ? "defer · " + a.field + " · " + a.reason : a.type,
      changed,
      a.type === "restore" ? a.from : null,
      intentDNA(next),
    ],
  );
  if (next.confirmed)
    await c.db.query("insert into confirmation(org,brief,number,actor) values($1,$2,$3,$4)", [
      c.org,
      r.id,
      next.revision,
      c.uid,
    ]);
  await c.db.query(
    `update requirement set title=$3,category=$4,quantity=$5,budget=$6,deadline=$7,status=$8,
   revision=revision+1,version=version+1,"updatedAt"=now() where org=$1 and id=$2`,
    [c.org, r.id, ...summary(next), status],
  );
  await c.db.query("delete from draft where org=$1 and brief=$2", [c.org, r.id]);
  await event(
    c,
    next.confirmed
      ? "Requirement confirmed"
      : a.type === "restore"
        ? "Revision restored"
        : "Revision saved",
    r.id,
  );
  return r.id as string;
}
export async function overview(c: Context) {
  const { rows } = await c.db.query(
    `select status,count(*)::int n from requirement r where ${visible} group by status`,
    scope(c),
  );
  return Object.fromEntries(rows.map((row) => [row.status, row.n])) as Record<string, number>;
}
async function version(c: Context, id: string, n: number) {
  const {
    rows: [row],
  } = await c.db.query(
    "select snapshot from revision where org=$1 and brief=$2 and number=$3 and schema=1",
    [c.org, id, n],
  );
  ensure(row, 404);
  return intentSchema.parse(row.snapshot);
}
export async function history(c: Context, id: string, from: number, to: number) {
  await resource(c, id);
  const earlier = await version(c, id, from),
    later = await version(c, id, to);
  const { rows } = await c.db.query(
    `select v.number,v.created,v.origin,v.changed,v.restored,u.name
 from revision v left join "user" u on v.actor=u.id where v.org=$1 and v.brief=$2 and v.number<=$3 order by v.number desc limit 20`,
    [c.org, id, to],
  );
  return { earlier, later, changes: difference(earlier, later), rows };
}
const draftInput = z.strictObject({ type: z.literal("autosave"), ...target, text: sourceSchema });
export async function autosave(c: Context, raw: unknown) {
  const a = draftInput.parse(raw);
  const r = await resource(c, a.id, a.version);
  ensure(r.status !== "ARCHIVED", 409);
  await c.db.query(
    `insert into draft(org,brief,body) values($1,$2,$3)
 on conflict(org,brief) do update set body=excluded.body,updated=now()`,
    [c.org, a.id, a.text],
  );
  await c.db.query(
    `update requirement set status='DRAFT',budget=null,quantity='',deadline=null,category='',title=$3,
 version=version+1,"updatedAt"=now() where org=$1 and id=$2`,
    [c.org, a.id, Array.from(a.text.trim()).slice(0, 80).join("")],
  );
  return a.id;
}
