import { option, problem, type Part, type Task, type Option, type Issue } from "./model";
type Publication = {
  ref: string;
  version: number;
  name: string;
  claims: {
    process: string;
    products: string[];
    unit: string;
    min: number | null;
    max: number | null;
    fresh: string;
    support: string;
    conditions: string;
    materials: string[];
  }[];
};
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export function seeds(t: Task, p: Publication, scope: string) {
  return p.claims.slice(0, 32).flatMap((c, i) => {
    if (c.support === "UNSUPPORTED" || !c.products.some((v) => same(v, t.product)) || c.unit !== t.unit)
      return [];
    return [
      option.parse({
        task: t.id,
        id: t.id + "." + p.ref + "." + i,
        supplier: p.ref,
        name: p.name,
        process: t.process,
        unit: t.unit,
        product: t.product,
        spec: t.spec,
        format: t.format,
        location: t.location,
        publication: p.ref + "." + p.version + "." + i,
        source: null,
        scope,
        active: true,
        fresh: c.fresh === "CURRENT",
        conditional: !!c.conditions || c.support !== "SUPPORTED",
        participation: "not requested",
        quantity: null,
        quote: null,
        terms: { minimum: c.min, maximum: c.max, fits: null },
      }),
    ];
  });
}
export function included(o: Option) {
  return o.active && !["declined", "withdrawn"].includes(o.participation);
}
export function compatibility(t: Task, { candidate: o, count }: Part, split: boolean) {
  const issues: Issue[] = [];
  if (!included(o)) throw Error("Unavailable");
  if (
    o.task !== t.id ||
    o.product !== t.product ||
    o.process !== t.process ||
    o.unit !== t.unit ||
    o.format !== t.format ||
    o.location !== t.location ||
    o.spec !== t.spec
  )
    issues.push(problem(t.id, "Process or specification mismatch", true));
  if (!o.fresh || !o.source || o.participation !== "declared" || o.conditional)
    issues.push(problem(t.id, "Current unconditional declaration required"));
  const a = o.terms;
  for (const [k, v] of [
    ["Material, dimensions, tolerance and process", a.fits],
    ["Grade and acceptance", a.quality],
    ...(split
      ? [
          ["Split consent", a.split],
          ["Parallel production", a.parallel],
        ]
      : []),
  ] as [string, boolean | null][])
    if (v !== true) issues.push(problem(t.id, k, v === false));
  if (!a.facility) issues.push(problem(t.id, "Facility missing"));
  if (!a.yieldBps) issues.push(problem(t.id, "Yield missing"));
  else if (a.yieldBps < t.yieldBps) issues.push(problem(t.id, "Yield shortfall", true));
  if (o.quantity !== count && !o.tierPermission) issues.push(problem(t.id, "Quantity outside evidence"));
  return issues;
}
