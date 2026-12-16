import type { Claim } from "../../domain/intelligence/contracts";
export class Cache {
  private readonly records = new Map<string, { until: number; claims: Claim[] }>();
  constructor(
    private now = Date.now,
    private ttl = 60000,
    private max = 64,
  ) {}
  get(key: string) {
    const r = this.records.get(key);
    if (r && r.until > this.now()) return r.claims;
    this.records.delete(key);
  }
  put(key: string, claims: Claim[]) {
    if (this.records.size >= this.max) this.records.delete(this.records.keys().next().value!);
    this.records.set(key, { until: this.now() + this.ttl, claims });
  }
}
export function retryDelay(error: string, attempt: number, jitter = Math.random) {
  return error === "BUSY" && attempt === 0 ? 250 * 2 ** attempt + Math.floor(jitter() * 200) : null;
}
