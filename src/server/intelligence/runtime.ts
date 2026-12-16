import "server-only";
import { configuration } from "./cost";
import { openai } from "./providers";
import { instructions } from "./firewall";
export function runtime() {
  const e = process.env;
  if (
    e.RELAY_TARGET === "test" ||
    e.CI ||
    e.NODE_ENV === "test" ||
    e.RELAY_AI_ENABLED !== "true" ||
    e.RELAY_AI_PROVIDER !== "openai"
  )
    return null;
  const parsed = configuration.safeParse({
    model: e.RELAY_AI_MODEL,
    pricing: e.RELAY_AI_PRICING_VERSION,
    inputRate: e.RELAY_AI_INPUT_MICRO,
    outputRate: e.RELAY_AI_OUTPUT_MICRO,
    inputCap: e.RELAY_AI_MAX_INPUT_TOKENS,
    outputCap: e.RELAY_AI_MAX_OUTPUT_TOKENS,
    timeout: e.RELAY_AI_TIMEOUT_MS,
    daily: e.RELAY_AI_DAILY,
    monthly: e.RELAY_AI_MONTHLY,
    user: e.RELAY_AI_USER_DAILY,
    request: e.RELAY_AI_REQUEST,
  });
  if (!parsed.success || !e.RELAY_AI_KEY?.trim()) return null;
  const p = parsed.data;
  return { prices: p, provider: openai(p.model, e.RELAY_AI_KEY, p.outputCap, fetch, instructions) };
}
