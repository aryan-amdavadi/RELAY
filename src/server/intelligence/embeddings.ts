import { z } from "zod";
import { registry, registryVersion } from "../../domain/intelligence/concepts";
import { gateway, type IntelligenceProvider } from "./gateway";
import { fingerprint } from "./dna";

const meta = z.strictObject({
  id: z.string().min(1),
  revision: z.int().positive(),
  scope: z.string().min(1),
  dimensions: z.int().min(2).max(4096),
  version: z.string().min(1),
  concepts: z.array(z.string()).min(1).max(12),
});
export interface EmbeddingProvider extends IntelligenceProvider {
  kind: "fixture" | "local";
}
export async function embed(
  provider: EmbeddingProvider,
  raw: z.infer<typeof meta>,
  now: () => Date,
  signal?: AbortSignal,
) {
  const m = meta.parse(raw);
  if (!provider.model.trim() || !m.concepts.every((id) => registry.some((c) => c.id === id))) return null;
  const source = [...new Set(m.concepts)].sort().join(" ");
  const r = await gateway({ version: 1, task: "GENERATE_EMBEDDINGS", source }, provider, { signal });
  if (!r.ok || !("values" in r.data) || r.data.values.length !== m.dimensions) return null;
  const norm = Math.hypot(...r.data.values);
  if (!norm || !Number.isFinite(norm)) return null;
  return {
    ...m,
    model: r.model,
    provider: r.provider,
    registryVersion,
    generated: now().toISOString(),
    invalid: false,
    input: r.input,
    fingerprint: fingerprint(source),
    values: r.data.values.map((v) => v / norm),
  };
}
type Vector = NonNullable<Awaited<ReturnType<typeof embed>>>;
export function similarity(a: Vector | null, b: Vector | null) {
  if (
    !a ||
    !b ||
    a.invalid ||
    b.invalid ||
    a.scope !== b.scope ||
    a.model !== b.model ||
    a.provider !== b.provider ||
    a.version !== b.version ||
    a.dimensions !== b.dimensions ||
    a.registryVersion !== b.registryVersion
  )
    return null;
  return a.values.reduce((sum, v, i) => sum + v * b.values[i], 0);
}
