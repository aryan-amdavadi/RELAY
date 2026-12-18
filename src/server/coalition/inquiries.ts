import { create } from "../scout/threads";
import { matching } from "../matching/service";
import { ensure, type Context } from "../services/access";
import { taskScope } from "./evidence";
import type { Source } from "./context";
import type { Part } from "../../domain/coalition/model";
export async function inquire(c: Context, s: Source, parts: Part[], digest: string, clarify = false) {
  ensure(parts.length <= 5, 422);
  const base = { id: s.brief, revision: s.graph.revision, version: s.version, limit: 50 as const };
  const { state, run } = await matching(c, { ...base, action: "start" });
  const threads: string[] = [];
  for (const { candidate: o, count } of parts) {
    const { product, process, unit, spec, location, format, yieldBps, inputs, split } =
      s.graph.tasks.find((t) => t.id === o.task)!;
    const scope = taskScope(o, count, digest);
    const { rows } = await c.db.query(
      "select id,sent,state from inquiry where org=$1 and brief=$2 and number=$3 and scope=$4",
      [c.org, s.brief, s.graph.revision, scope],
    );
    if (rows.length) {
      if (clarify) ensure(rows[0].sent === 0 && rows[0].state === "DRAFT", 409);
      threads.push(rows[0].id);
      continue;
    }
    const draft = await create(
      c,
      {
        campaign: "Task review " + digest.slice(0, 12),
        target: { ...base, ref: o.supplier, state, run },
      },
      new Date(s.asOf),
      {
        scope,
        digest,
        ...(clarify ? { clarify: true } : {}),
        option: o.id,
        brief: {
          product,
          process,
          unit,
          spec,
          location,
          format,
          yieldBps,
          split,
          inputs: inputs.map(({ format, unit, ratio }) => ({ format, unit, ratio })),
          quantity: count,
          day: s.day,
          final: o.task === s.graph.final,
        },
      },
    );
    threads.push(draft.id);
  }
  return threads;
}
