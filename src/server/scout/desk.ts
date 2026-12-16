import { z } from "zod";
import { ensure, type Context } from "../services/access";
import { detail, item } from "./inbox";
import { latest, evidence } from "./evaluate";
import { lock, snapshot } from "./core";
import { resolution } from "../../domain/scout/resolution";
import { contradictions } from "../../domain/scout/contradictions";
import { timeline } from "./events";
export async function view(c: Context, raw: unknown) {
  const x = item.parse(raw),
    d = await detail(c, x);
  const r = await lock(c, x.id, x.side);
  const [last, previous] = await latest(c, r);
  const current = last && r.active ? last : null;
  const v = current ? (await snapshot(c, r, current.revision)).dna.visible : d.visible;
  const analysis = current ? resolution(v, current.payload, new Date().toISOString().slice(0, 10)) : null;
  const issues = current
    ? contradictions(
        current.payload,
        [],
        previous?.payload,
        current.created.toISOString(),
        v.fields.quantity,
      )
    : [];
  const earlier =
    r.sent > 1
      ? (await evidence(c, r))
          .filter((e) => e.revision < r.sent)
          .map((e) => ({
            number: e.number,
            revision: e.revision,
            payload: e.payload,
            questions: e.visible.questions,
          }))
      : [];
  return { ...d, earlier, current, analysis, issues, history: await timeline(c, x) };
}
export async function compare(c: Context, raw: unknown) {
  const ids = z.array(z.uuid()).min(2).max(3).parse(raw);
  ensure(new Set(ids).size === ids.length, 422);
  const rows: { brief: string; number: number; data: Awaited<ReturnType<typeof view>> }[] = [];
  for (const id of ids) {
    const r = await lock(c, id, "buyer");
    ensure(r.active && (!rows.length || (rows[0].brief === r.brief && rows[0].number === r.number)), 409);
    rows.push({ brief: r.brief, number: r.number, data: await view(c, { id, side: "buyer" }) });
  }
  return rows.map((r) => r.data);
}
