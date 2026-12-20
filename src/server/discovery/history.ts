import "server-only";
import { z } from "zod";
import { objective, result } from "../../domain/discovery/contracts";
import type { AuthorizedDiscoveryContext } from "./context";
import { ensure, type Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";

const snapshot = z.strictObject({ schema: z.literal(1), sourceStamp: z.string().regex(/^[a-f0-9]{64}$/), objective });
const runSnapshot = z.strictObject({ schema: z.literal(1), sourceStamp: z.string().regex(/^[a-f0-9]{64}$/), result });
const requestId = z.uuid();
const terminalRun = (value: unknown) => {
  const parsed = result.parse(value);
  ensure(["completed", "partial", "failed", "cancelled"].includes(parsed.state), 422);
  return parsed;
};

/** Actor-scoped append-only objective and completed-run history under a freshly authorized workspace. */
export async function history(c: Context, authorized: AuthorizedDiscoveryContext) {
  ensure(authorized.tenantId === c.org && authorized.actorId === c.uid, 403);
  const source = [c.org, authorized.inquiryId, authorized.inquiryRevision, c.uid];
  const [objectiveRows, runRows] = await Promise.all([
    c.db.query("select id,revision,request,digest,body,created from discovery_objective where org=$1 and brief=$2 and number=$3 and actor=$4 order by created desc,revision desc limit 200", source),
    c.db.query('select id,objective as objective_id,"objectiveRevision" as objective_revision,revision,request,stamp,digest,body,created from discovery_run where org=$1 and brief=$2 and number=$3 and actor=$4 order by created desc,revision desc limit 500', source),
  ]);
  const objectives = objectiveRows.rows.map((row) => {
    const body = snapshot.parse(row.body);
    ensure(row.digest === fingerprint(body) && Number(row.revision) === body.objective.revision && row.id === body.objective.id, 409);
    return { revision: Number(row.revision), request: String(row.request), digest: String(row.digest), body, created: row.created };
  });
  const runs = runRows.rows.map((row) => {
    const body = runSnapshot.parse(row.body);
    ensure(row.digest === fingerprint(body) && row.stamp === body.sourceStamp, 409);
    ensure(row.objective_id === body.result.objectiveId && Number(row.objective_revision) > 0 && Number(row.revision) === body.result.revision, 409);
    ensure(row.id === body.result.runId, 409);
    return { id: String(row.id), objectiveId: String(row.objective_id), objectiveRevision: Number(row.objective_revision), revision: Number(row.revision), request: String(row.request), digest: String(row.digest), body, created: row.created };
  });

  async function saveObjective(request: string, raw: unknown, stop: () => boolean = () => false) {
    const token = requestId.parse(request);
    const parsed = objective.parse(raw);
    ensure(parsed.inquiryId === authorized.inquiryId, 403);
    const body = snapshot.parse({ schema: 1, sourceStamp: authorized.sourceStamp, objective: parsed });
    const digest = fingerprint(body);
    const existingRequest = objectives.find((item) => item.request === token);
    if (existingRequest) {
      ensure(existingRequest.digest === digest && !stop(), 409);
      return existingRequest.revision;
    }
    const prior = objectives.filter((item) => item.body.objective.id === parsed.id).map((item) => item.revision);
    const latest = Math.max(0, ...prior);
    ensure(parsed.revision === latest + 1 && !stop(), 409);
    await c.db.query(
      "insert into discovery_objective(id,org,brief,number,actor,revision,request,digest,body) values($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [parsed.id, c.org, authorized.inquiryId, authorized.inquiryRevision, c.uid, parsed.revision, token, digest, body],
    );
    ensure(!stop(), 409);
    objectives.unshift({ revision: parsed.revision, request: token, digest, body, created: new Date() });
    return parsed.revision;
  }

  async function appendRun(request: string, objectiveId: string, objectiveRevision: number, expectedSourceStamp: string, raw: unknown, stop: () => boolean = () => false) {
    const token = requestId.parse(request);
    ensure(z.string().regex(/^[a-f0-9]{64}$/).parse(expectedSourceStamp) === authorized.sourceStamp, 409);
    const parsed = terminalRun(raw);
    const id = parsed.runId;
    ensure(parsed.objectiveId === objectiveId && parsed.revision > 0, 403);
    const savedObjective = objectives.find((item) => item.body.objective.id === objectiveId && item.revision === objectiveRevision);
    ensure(savedObjective, 404);
    const body = runSnapshot.parse({ schema: 1, sourceStamp: authorized.sourceStamp, result: parsed });
    const digest = fingerprint(body);
    const duplicate = runs.find((item) => item.request === token);
    if (duplicate) {
      ensure(duplicate.id === id && duplicate.digest === digest && duplicate.body.result.objectiveId === objectiveId && duplicate.objectiveRevision === objectiveRevision && duplicate.body.result.revision === parsed.revision && duplicate.body.result.runId === id && !stop(), 409);
      return duplicate.revision;
    }
    const prior = runs.filter((item) => item.objectiveId === objectiveId && item.objectiveRevision === objectiveRevision).map((item) => item.revision);
    const latest = Math.max(0, ...prior);
    ensure(parsed.revision === latest + 1 && parsed.runId === id && !stop(), 409);
    await c.db.query(
      "insert into discovery_run(id,org,brief,number,actor,objective,\"objectiveRevision\",revision,request,stamp,digest,body) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
      [id, c.org, authorized.inquiryId, authorized.inquiryRevision, c.uid, objectiveId, objectiveRevision, parsed.revision, token, authorized.sourceStamp, digest, body],
    );
    ensure(!stop(), 409);
    runs.unshift({ id, objectiveId, objectiveRevision, revision: parsed.revision, request: token, digest, body, created: new Date() });
    return parsed.revision;
  }

  function lookupRun(request: string, objectiveId: string, objectiveRevision: number) {
    const token = requestId.parse(request);
    const existing = runs.find((item) => item.request === token);
    if (!existing) return null;
    ensure(existing.body.sourceStamp===authorized.sourceStamp,409);
    ensure(existing.objectiveId === objectiveId && existing.objectiveRevision === objectiveRevision, 409);
    return existing.body.result;
  }

  return {
    objectives: objectives.map(({ revision, body, created }) => ({ current:body.sourceStamp===authorized.sourceStamp,revision, objective: body.objective, created })),
    runs: runs.filter(item=>item.body.sourceStamp===authorized.sourceStamp).map(({ id, objectiveId, objectiveRevision, revision, body, created }) => ({ id, objectiveId, objectiveRevision, revision, result: body.result, created })),
    saveObjective,
    appendRun,
    lookupRun,
  };
}
