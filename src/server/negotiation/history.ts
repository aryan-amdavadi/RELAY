import "server-only";
import { record, type Entry } from "../../domain/negotiation/rounds";
import type { context } from "./alternatives";
import { ensure, type Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";
import { z } from "zod";
export async function history(c: Context, x: Awaited<ReturnType<typeof context>>, session: string) {
  const key = [c.org, c.uid, z.uuid().parse(session)];
  const { rows } = await c.db.query(
    "select revision,request,stamp,digest,body,created from negotiation_run where org=$1 and actor=$2 and session=$3 order by revision limit 100",
    key,
  );
  const entries = rows.map((r, i) => {
    const body = record.parse(r.body);
    ensure(
      r.revision === i + 1 &&
        r.stamp === x.stamp &&
        r.digest === fingerprint(body) &&
        body.parent === i &&
        fingerprint(body.source) === fingerprint(x.ref),
      409,
    );
    return body;
  });
  const latest = entries.length;
  async function append(request: string, item: Entry, stop: () => boolean) {
    const body = record.parse(item),
      digest = fingerprint(body);
    ensure(!stop() && fingerprint(body.source) === fingerprint(x.ref), 409);
    const same = rows.find((r) => r.request === request);
    if (same) {
      ensure(same.revision === latest && same.digest === digest, 409);
      return latest;
    }
    ensure(body.parent === latest && latest < 100 && !entries.some((e) => e.action === "close"), 409);
    await c.db.query(
      "insert into negotiation_run(org,actor,session,brief,number,inquiry,response,revision,request,stamp,digest,body) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
      [
        ...key,
        x.ref.brief,
        x.focus.source.confirmed,
        x.ref.inquiry,
        x.ref.number,
        latest + 1,
        z.uuid().parse(request),
        x.stamp,
        digest,
        body,
      ],
    );
    ensure(!stop(), 409);
    return latest + 1;
  }
  return {
    entries,
    latest,
    append,
    versions: rows.map((r, i) => ({
      revision: i + 1,
      action: entries[i].action,
      created: r.created.toISOString() as string,
    })),
  };
}
