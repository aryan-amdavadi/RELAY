import { z } from "zod";
const label = z.string().regex(/^[a-zA-Z0-9._-]{1,80}$/);
const limit = z
  .string()
  .regex(/^[1-9]\d{0,11}$/)
  .transform(Number);
export const configuration = z.object({
  model: label,
  pricing: label,
  inputRate: limit.pipe(z.number().max(1000000)),
  outputRate: limit.pipe(z.number().max(1000000)),
  inputCap: limit.pipe(z.number().max(32000)),
  outputCap: limit.pipe(z.number().max(4096)),
  timeout: limit.pipe(z.number().max(12000)),
  daily: limit,
  monthly: limit,
  request: limit,
  user: limit,
});
export type Pricing = z.infer<typeof configuration>;
export function cost(p: Pricing, input = p.inputCap, output = p.outputCap) {
  return BigInt(input) * BigInt(p.inputRate) + BigInt(output) * BigInt(p.outputRate);
}
export function fits(spent: string, amount: bigint, cap: number) {
  return BigInt(spent) + amount <= BigInt(cap);
}
