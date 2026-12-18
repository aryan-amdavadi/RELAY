import { offer } from "../pricing/contracts";
import { assess, timing } from "../pricing/assess";
export function normalize(raw: unknown) {
  const input = offer.parse(raw);
  if (!input.access || !input.visible || input.withdrawn || input.superseded || !input.sameRevision)
    throw Error("Unavailable");
  const d = assess(input),
    validity = timing(input);
  const valid = Number.isFinite(Date.parse(validity)),
    t = input.terms;
  const fees = t.extras.map(({ key, basis, amount, disposition, rateBps }) => ({
    key,
    basis,
    amount,
    disposition,
    rateBps,
  }));
  const contradictions = d.reasons.filter((r) => /MISMATCH|CONFLICT|DUPLICATE|INVALID|EXCEEDS/.test(r));
  const deposit = fees.some((f) => f.disposition === "ADVANCE") ? (d.cost?.cash.advance ?? null) : null;
  return {
    input,
    d,
    validity,
    valid,
    contradictions,
    terms: {
      currency: input.currency,
      product: input.product,
      quantity: input.quoteQuantity,
      unit: input.unit,
      unitPrice: input.unitMinor,
      minimum: t.minimum,
      basis: t.basis,
      tiers: t.tiers,
      fees,
      delivered: t.delivered,
      remainderIncluded: t.remainderIncluded,
      deadline: input.arrivalBy,
      window: input.arrivalWindow,
      quality: input.technical,
      capacity: input.availability,
      inspection: null,
      warranty: null,
      deposit,
      paymentDays: null,
    },
    unknown: [...(d.cost?.missing ?? []), ...d.issues.map((i) => i.code), ...(!valid ? [validity] : [])],
  };
}
export type Commercial = ReturnType<typeof normalize>;
