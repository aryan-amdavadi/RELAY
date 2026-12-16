import "server-only";
import { z } from "zod";
import { setTimeout as pause } from "node:timers/promises";
import { ensure, workspace, type Context, type Identity } from "../services/access";
import { resource } from "../services/authorization";
import { detail } from "../services/requirements";
import { current } from "../services/portal";
import { claims } from "../services/claims";
import { mode, route } from "../../domain/intelligence/routing";
import { tasks, type Claim } from "../../domain/intelligence/contracts";
import { registryVersion } from "../../domain/intelligence/concepts";
import { buyerDraft } from "../../domain/intelligence/buyer";
import { supplierDraft } from "../../domain/intelligence/supplier";
import { locks } from "../../domain/intelligence/guardian";
import { reconcile } from "../../domain/intelligence/reconcile";
import { policy } from "./policy";
import { runtime } from "./runtime";
import { reserve, reconcileUsage } from "./usage";
import { gateway } from "./gateway";
import { blocked, promptVersion } from "./firewall";
import { fingerprint } from "./dna";
import { Cache, retryDelay } from "./cache";

const command = z.strictObject({
  org: z.uuid(),
  actor: z.string(),
  id: z.uuid(),
  version: z.int().positive(),
  task: z.enum(tasks),
  mode,
  approved: z.boolean(),
  preview: z.string().max(4000),
});
type Command = z.infer<typeof command>;
async function context(c: Context, x: Command) {
  if (x.task.includes("CAPABILITY")) {
    const p = await current(c, x.version);
    const item = (await claims(c, p)).find((i) => i.id === x.id);
    ensure(item, 404);
    const s = item.spec;
    const d = supplierDraft(s.source || s.description || s.name);
    const facts = Object.entries(s)
      .filter(([k, v]) => k !== "source" && v)
      .map(([field, value]) => ({ field, value, reason: "Supplier record" }));
    return {
      ...d,
      revision: item.version,
      protectedFacts: [
        ...facts,
        ...d.facts.map((f) => ({ field: f.field, value: f.value, reason: "Source declaration" })),
      ],
    };
  }
  const record = await resource(c, x.id, x.version);
  const { intent, text } = await detail(c, x.id);
  ensure(
    intent && record.status !== "ARCHIVED" && record.status !== "DRAFT" && intent.original === text,
    409,
  );
  return { ...buyerDraft(intent), protectedFacts: locks(intent) };
}
const cache = new Cache();
const active = new Set<string>();
export type Analysis = {
  mode: Command["mode"];
  reason: string;
  warnings: string[];
  review: ReturnType<typeof reconcile>;
};
export async function analyze(
  id: Identity,
  raw: unknown,
  signal: AbortSignal,
  config = runtime(),
): Promise<Analysis> {
  const x = command.parse(raw);
  ensure(x.actor === id.uid && x.task !== "GENERATE_EMBEDDINGS");
  const input = { task: x.task, source: x.preview, version: 1 as const };
  async function check(c: Context) {
    const d = await context(c, x);
    ensure(x.preview === d.source, 409);
    const p = await policy(c);
    const decision = route(input, {
      ...p,
      complete: d.complete,
      ambiguous: d.ambiguous,
      mode: x.mode,
      configured: !!config,
      budget: true,
      safe:
        x.approved &&
        !blocked(d.source) &&
        Buffer.byteLength(JSON.stringify({ source: d.source })) + 4096 <= (config?.prices.inputCap ?? 0),
    });
    const key = fingerprint([
      x,
      id.sid,
      d.revision,
      p.version,
      p.consentVersion,
      config?.prices,
      registryVersion,
      promptVersion,
      input.version,
    ]);
    return { d, key, decision };
  }
  const { d, key, decision } = await workspace(id, x.org, check);
  const local = (reason: string): Analysis => ({
    mode: "DETERMINISTIC",
    reason,
    warnings: d.warnings,
    review: [],
  });
  const review = (proposals: Claim[], reason: string): Analysis => ({
    mode: x.mode,
    reason,
    warnings: d.warnings,
    review: reconcile({ id: x.id, revision: d.revision, source: d.source }, d.protectedFacts, proposals),
  });
  if (!config || !decision.external) return local(decision.reason);
  const prior = cache.get(key);
  if (prior) return review(prior, "Reused recent analysis");
  if (active.has(key) || active.size >= 32) return local("Analysis already in progress or busy");
  active.add(key);
  try {
    const { prices, provider } = config;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal.aborted) return local("Cancelled");
      const booking = await workspace(id, x.org, async (c) => {
        const fresh = await check(c);
        if (!fresh.decision.external || fresh.key !== key) return null;
        return reserve(c, prices, input.task, decision.reason);
      });
      if (!booking) return local("Budget or permissions unavailable");
      const result = await workspace(id, x.org, async (c) => {
        const r = await gateway(input, provider, {
          signal,
          timeout: prices.timeout,
          authorized: async () => {
            const fresh = await check(c);
            return fresh.key === key && fresh.decision.external;
          },
        });
        await reconcileUsage(c, booking, prices, r);
        return r;
      });
      if (result.ok && "claims" in result.data) {
        cache.put(key, result.data.claims);
        return review(result.data.claims, decision.reason);
      }
      const error = result.ok ? "INVALID_OUTPUT" : result.error;
      const delay = retryDelay(error, attempt);
      if (delay === null) return local("External AI unavailable · " + error);
      await pause(delay, undefined, { signal }).catch(() => {});
    }
    return local("Provider busy");
  } finally {
    active.delete(key);
  }
}
