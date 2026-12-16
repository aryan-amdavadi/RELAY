import { z } from "zod";
import { fieldsFor, type Input, type Claim } from "../../domain/intelligence/contracts";
import { Failure, type IntelligenceProvider } from "./gateway";

export function localProvider(extract: (i: Input) => Claim[]): IntelligenceProvider {
  return {
    kind: "local",
    name: "RELAY",
    model: "rules-1",
    async generate(input) {
      return { data: { version: 1, claims: extract(input) } };
    },
  };
}
export function fixtureProvider(fixtures: ReadonlyMap<string, unknown>): IntelligenceProvider {
  return {
    kind: "fixture",
    name: "synthetic",
    model: "fixture-1",
    async generate(i) {
      const data = fixtures.get(i.task + ":" + i.source);
      if (!data) throw new Failure("UNAVAILABLE");
      return { data };
    },
  };
}
async function read(r: Response) {
  if (!r.ok || !r.body) {
    await r.body?.cancel();
    throw new Failure(
      r.status === 429 && !r.headers.has("retry-after")
        ? "BUSY"
        : r.status === 401 || r.status === 403
          ? "DENIED"
          : "UNAVAILABLE",
    );
  }
  const stream = r.body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let total = 0,
    text = "";
  for (;;) {
    const chunk = await stream.read();
    if (chunk.done) break;
    if ((total += chunk.value.byteLength) > 64000) {
      await stream.cancel();
      throw new Failure("INVALID_OUTPUT");
    }
    text += decoder.decode(chunk.value, { stream: true });
  }
  try {
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch {
    throw new Failure("INVALID_OUTPUT");
  }
}
const reply = z.object({
  id: z.string(),
  status: z.string(),
  model: z.string(),
  output: z.array(
    z.object({
      type: z.string(),
      content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
    }),
  ),
  usage: z.object({ input_tokens: z.int(), output_tokens: z.int() }).nullish(),
});
export function openai(
  model: string,
  key: string,
  maxOutput: number,
  transport: typeof fetch,
  instructions: (i: Input) => string,
): IntelligenceProvider {
  return {
    name: "OpenAI",
    model,
    kind: "external",
    async generate(i, signal) {
      if (i.task === "GENERATE_EMBEDDINGS") throw new Failure("DENIED");
      const props = {
        field: { type: "string", enum: [...fieldsFor(i.task)] },
        value: { type: "string" },
        quote: { type: "string" },
        start: { type: "integer" },
        end: { type: "integer" },
      };
      const schema = {
        type: "object",
        additionalProperties: false,
        required: ["version", "claims"],
        properties: {
          version: { type: "integer", enum: [1] },
          claims: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: props,
              required: Object.keys(props),
            },
          },
        },
      };
      const raw = await read(
        await transport("https://api.openai.com/v1/responses", {
          method: "POST",
          signal,
          redirect: "error",
          cache: "no-store",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
          body: JSON.stringify({
            model,
            store: false,
            instructions: instructions(i),
            input: JSON.stringify({ source: i.source }),
            max_output_tokens: maxOutput,
            text: { format: { type: "json_schema", name: i.task, strict: true, schema } },
          }),
        }),
      );
      const r = reply.safeParse(raw);
      if (!r.success) throw new Failure("INVALID_OUTPUT");
      const { status, output, usage, id } = r.data;
      const parts = output.filter((o) => o.type === "message").flatMap((o) => o.content ?? []);
      if (
        status !== "completed" ||
        parts.length !== 1 ||
        parts[0].type !== "output_text" ||
        !parts[0].text
      )
        throw new Failure("REFUSED");
      try {
        return {
          data: JSON.parse(parts[0].text),
          requestId: id,
          input: usage?.input_tokens,
          output: usage?.output_tokens,
        };
      } catch {
        throw new Failure("INVALID_OUTPUT");
      }
    },
  };
}
