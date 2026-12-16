import { compile as deterministic } from "../../domain/intent/compiler";
import { inputSchema, intentSchema, type Input, type Intent } from "../../domain/intent/schemas";

export interface IntentProvider {
  compile(input: Input): Promise<unknown>;
}
export const deterministicProvider: IntentProvider = {
  async compile(input) {
    return deterministic(input);
  },
};

// The registry returns unconfirmed suggestions only. No provider owns buyer state.
export class ProviderRegistry {
  private readonly providers = new Map<string, IntentProvider>([
    ["deterministic", deterministicProvider],
  ]);
  register(name: string, provider: IntentProvider) {
    if (this.providers.has(name)) throw Error("Provider already registered.");
    this.providers.set(name, provider);
  }
  async compile(raw: Input, name = "deterministic"): Promise<Intent> {
    const input = inputSchema.parse(raw);
    const provider = this.providers.get(name);
    if (!provider) throw Error("Unknown provider.");
    const suggestion = intentSchema.parse(await provider.compile({ ...input }));
    if (
      suggestion.id !== input.id ||
      suggestion.original !== input.text ||
      suggestion.confirmed ||
      suggestion.revision !== 1 ||
      Object.keys(suggestion.corrections).length ||
      Object.values(suggestion.fields).some(
        (f) => !f.needsConfirmation || f.verification === "confirmed",
      ) ||
      suggestion.constraints.some((c) => c.confirmed)
    )
      throw Error("Invalid suggestion state.");
    for (const fact of [
      ...suggestion.constraints,
      ...Object.values(suggestion.fields).flatMap((f) => f.facts),
    ]) {
      if (
        fact.method.startsWith("user") ||
        !fact.evidence.length ||
        fact.evidence.some(
          (e) => e.end > input.text.length || input.text.slice(e.start, e.end) !== e.text,
        )
      )
        throw Error("Invalid source evidence.");
    }
    // Never import model-authored decisions or drop a deterministic constraint.
    // Future adapters can propose separately displayed, evidence-backed additions.
    const trusted = deterministic(input);
    if (JSON.stringify(trusted) !== JSON.stringify(suggestion))
      throw Error("Unverified suggestions require a separate review channel.");
    return trusted;
  }
}
