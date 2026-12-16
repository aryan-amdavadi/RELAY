import { blocked, unsafeOutput } from "./firewall";
import { z } from "zod";
import { request, response, limits, vector, type Input } from "../../domain/intelligence/contracts";

export const failures = [
  "INVALID_INPUT",
  "DENIED",
  "CANCELLED",
  "TIMEOUT",
  "BUSY",
  "UNAVAILABLE",
  "INVALID_OUTPUT",
  "REFUSED",
] as const;
export class Failure extends Error {
  constructor(readonly code: (typeof failures)[number]) {
    super(code);
  }
}
const envelope = z.strictObject({
  data: z.unknown(),
  requestId: z
    .string()
    .regex(/^[\w-]{1,120}$/)
    .optional(),
  input: z.int().nonnegative().optional(),
  output: z.int().nonnegative().optional(),
});
export interface IntelligenceProvider {
  kind: "local" | "fixture" | "external";
  name: string;
  model: string;
  generate(input: Input, signal: AbortSignal): Promise<unknown>;
}
export type Gate = {
  signal?: AbortSignal;
  timeout?: number;
  now?: () => number;
  authorized?: (input: Input) => Promise<boolean>;
};
export async function gateway(raw: unknown, p: IntelligenceProvider, g: Gate = {}) {
  const now = g.now ?? Date.now,
    start = now();
  const meta = () => ({ provider: p.name, model: p.model, latency: Math.max(0, now() - start) });
  try {
    const parsed = request.safeParse(raw);
    if (!parsed.success) throw new Failure("INVALID_INPUT");
    const input = parsed.data;
    if (p.kind === "external" && blocked(input.source)) throw new Failure("DENIED");
    if (p.kind === "external" && !(await g.authorized?.(input))) throw new Failure("DENIED");
    const ms = Math.min(g.timeout ?? 12000, limits(input.task).timeout);
    const timer = AbortSignal.timeout(ms);
    const signal = g.signal ? AbortSignal.any([timer, g.signal]) : timer;
    const stop = () => new Failure(timer.aborted ? "TIMEOUT" : "CANCELLED");
    if (signal.aborted) throw stop();
    const res = await Promise.race([
      new Promise<never>((_, reject) =>
        signal.addEventListener("abort", () => reject(stop()), { once: true }),
      ),
      p.generate(input, signal),
    ]);
    if (JSON.stringify(res)?.length > 64000) throw new Failure("INVALID_OUTPUT");
    const parsedEnvelope = envelope.safeParse(res);
    if (!parsedEnvelope.success) throw new Failure("INVALID_OUTPUT");
    const { data, ...usage } = parsedEnvelope.data;
    const result = (input.task === "GENERATE_EMBEDDINGS" ? vector : response(input.task)).safeParse(data);
    if (!result.success || ("claims" in result.data && result.data.claims.some(unsafeOutput)))
      throw new Failure("INVALID_OUTPUT");
    return { ...meta(), ...usage, ok: true as const, data: result.data };
  } catch (e) {
    return {
      ...meta(),
      ok: false as const,
      error: e instanceof Failure ? e.code : ("UNAVAILABLE" as const),
    };
  }
}
export type Result = Awaited<ReturnType<typeof gateway>>;
