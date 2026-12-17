import type { Quote } from "../scout/quote";
import { terms, type Charge } from "./contracts";
export function sourceTerms(q: Quote) {
  const t = q.terms ?? terms.parse({ schema: 1 });
  const extras: Charge[] = [...t.extras];
  const add = (key: string, amount: number | null, disposition: Charge["disposition"]) =>
    extras.push({
      key,
      amount,
      disposition,
      basis: "ORDER",
      condition: "",
      required: false,
      rateBps: null,
      taxBase: null,
      rounding: null,
      wording: "quote." + key,
    });
  for (const k of ["setup", "customization", "packaging", "tax", "shipping", "other"] as const) {
    if (q[k] !== null || !q.terms) add(k, q[k], "EXTRA");
  }
  if (q.optional !== null) add("optional", q.optional, "OPTIONAL");
  for (const [key, flag] of [
    ["tax", q.taxIncluded],
    ["shipping", q.shippingIncluded],
  ] as const) {
    if ((flag === "NO" || (!q.terms && flag !== "YES")) && q[key] !== null)
      add(key + " inclusion", null, "UNRESOLVED");
  }
  return { ...t, extras, remainderIncluded: q.terms ? t.remainderIncluded : true };
}
