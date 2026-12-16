import type { Intent } from "../../domain/intent/schemas";
import { buyer, option, type Buyer, type Clock } from "../../domain/matching/contracts";
import { same } from "../../domain/matching/process";
import { choose, evaluate } from "../../domain/matching/engine";
import { destination, coverage } from "../../domain/suppliers/geography";
import type { Publication } from "./sources";
import { ensure } from "../services/access";
export function demand(i: Intent) {
  const f = i.fields,
    q = f.quantity.facts[0],
    price = f.budget.facts[0],
    deadline = f.deadline.facts[0],
    locations = f.destination.facts.map((x) => x.value);
  ensure(q?.count && price && deadline && locations.length, 409);
  const material = f.material.facts.find((a) => a.priority === "mandatory");
  const primary = new Set([
    q,
    price,
    deadline,
    ...f.destination.facts,
    ...f.product.facts,
    ...(material ? [material] : []),
  ]);
  const personal =
    f.personalization.value === "Yes" &&
    f.personalization.facts.length === 1 &&
    f.personalization.facts[0].priority === "mandatory";
  const extra: Buyer["extra"] = Object.values(f).flatMap((x) =>
    x.facts
      .filter(
        (a) => !primary.has(a) && a.field !== "category" && !(personal && a.field === "personalization"),
      )
      .map((a) => ({
        field: a.field,
        value: a.value,
        preference: ["preferred", "optional"].includes(a.priority),
        excluded: a.priority === "excluded",
      })),
  );
  if (q.operator !== "=" || f.quantity.facts.length > 1)
    extra.push({
      field: "order scope",
      value: "Clarify quantity range or separate deliverables",
      preference: false,
      excluded: false,
    });
  if (f.product.facts.length !== 1)
    extra.push({ field: "scope", value: "Confirm product scope", preference: false, excluded: false });
  const amount =
    price.money && ["<", "<="].includes(price.operator) && price.money.basis === "total"
      ? price.money.paise
      : null;
  return buyer.parse({
    product: f.product.value,
    quantity: q.count.amount,
    unit: q.unit,
    packSize: q.count.packSize,
    material: material?.value,
    personalization: personal ? "individual names" : undefined,
    destination: locations[0],
    additional: locations.slice(1),
    arriveBy: ["<", "<="].includes(deadline.operator) ? (deadline.date ?? null) : null,
    strictDeadline: deadline.operator === "<",
    currency: price.unit || "Unspecified",
    totalCeilingMinor: amount,
    ceilingOperator: price.operator === "<" ? "LT" : "LTE",
    extra,
  });
}
export function candidate(p: Publication, b: Buyer, t: Clock) {
  const service = (city: string) => {
    const service = p.coverage && coverage.parse(p.coverage);
    if (
      service?.localDelivery === "Yes" &&
      destination(service, { city }, "localDelivery") === "DECLARED"
    )
      return "YES";
    return null;
  };
  const options = p.claims.slice(0, 32).map((k, index) => {
    const product = k.products.find((x) => same(x, b.product));
    const excluded = (name: string) => k.limits.some((x) => same(x, name));
    const named = !!product;
    const personalizationDenied =
      k.personalization === "UNSUPPORTED" ||
      k.limits.some((x) =>
        /^(individual names?|distinct names?|individual personalization|unique names?)$/i.test(x),
      );
    const facts = option.parse({
      product: product ?? k.products[0] ?? null,
      productSupport:
        excluded(b.product) || (named && k.support === "UNSUPPORTED")
          ? "NO"
          : named && k.support === "SUPPORTED"
            ? "YES"
            : null,
      minimum: named ? k.min : null,
      maximum: named ? k.max : null,
      unit: named ? k.unit : null,
      materialSupport:
        !b.material || !named
          ? null
          : excluded(b.material)
            ? "NO"
            : k.materials.some((m) => same(m, b.material!))
              ? "YES"
              : null,
      personalizationScope: product,
      personalizationSupport: personalizationDenied
        ? "NO"
        : k.personalization === "SUPPORTED"
          ? "YES"
          : null,
      execution: k.execution === "SUBCONTRACTED" ? "OUTSOURCED" : k.execution,
      conditions: k.conditions || (k.support === "CONDITIONAL" ? "Confirm process conditions" : ""),
      destinationServed: service(b.destination),
      otherStops: b.additional.map(service),
      fresh: k.fresh,
      observed: k.observed,
      expiry: k.expiry,
      supported: named && k.support === "SUPPORTED" ? [k.process, ...k.customization] : [],
      excluded: named ? k.limits : [],
    });
    const decision = evaluate(b, facts, t);
    return {
      ...decision,
      key: String(index + 1).padStart(3, "0"),
      label: k.name,
      process: k.process,
      observed: k.observed,
      expiry: k.expiry,
      fresh: k.fresh,
      limits: k.limits,
      conditions: k.conditions,
      evidence: k.evidence.map((e) => ({ scope: e.scope, state: e.state, until: e.until })),
      availability: k.availability,
    };
  });
  const complete = p.claims.length <= 32;
  const { best, alternatives } = choose(options, complete);
  return {
    ref: p.ref,
    name: p.name,
    publication: p.version,
    regions: p.regions,
    complete,
    ...best,
    alternatives: alternatives.map((a) => ({
      key: a.key,
      label: a.label,
      outcome: a.outcome,
      reasons: a.checks
        .filter((c) => c.mandatory && c.verdict !== "PASS")
        .map((c) => c.dimension + " · " + c.reason),
    })),
  };
}
export type Candidate = ReturnType<typeof candidate>;
