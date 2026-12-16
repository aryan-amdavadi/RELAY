import { concepts, registryVersion } from "../../domain/intelligence/concepts";
import type { Claim } from "../../domain/capabilities/schema";
import { summary, atDate, type Passport } from "../../domain/suppliers/passport";
import { fingerprint } from "./dna";
function project(s: ReturnType<typeof summary>) {
  const terms = [s.process, s.name, ...s.products, ...s.materials, ...s.customization];
  return { ...s, concepts: concepts(terms.join(", ")) };
}
export function privateDNA(profile: string, id: string, version: number, s: Claim, observed: Date) {
  const data = {
    schema: 1,
    registryVersion,
    scope: "PRIVATE",
    claim: project(summary(s)),
    execution: s.execution,
    upstream: s.upstream,
    downstream: s.downstream,
    regions: s.regions,
    expiry: s.expiry,
    visibility: s.visibility,
  };
  return {
    ...data,
    profile,
    id,
    version,
    observed: observed.toISOString(),
    fingerprint: fingerprint(data),
  };
}
export function publishedDNA(profile: string, v: Passport) {
  const claims = atDate(v, new Date(v.updated)).claims.map((c, index) => ({
    ...project(c),
    reference: v.revision + "." + index,
  }));
  const data = { schema: 1, registryVersion, scope: "PUBLICATION", regions: v.regions, claims };
  return { ...data, profile, revision: v.revision, fingerprint: fingerprint(data) };
}
