import { normalize, validate, type Reply } from "./answers";
import { arithmetic } from "./quote";
import type { Preview } from "./disclosure";
export function inScope(v: Preview, r: Reply) {
  const q = r.quote,
    b = v.fields;
  return (
    (!r.declaration || !!v.coalition) &&
    validate(v, r) &&
    (!q ||
      (q.line === b.product &&
        q.quantity === b.quantity &&
        q.unit === b.unit &&
        q.currency === b.currency))
  );
}
export function resolution(v: Preview, r: Reply, date: string) {
  if (!inScope(v, r)) throw Error("Wrong response scope");
  const expired = !!r.validThrough && r.validThrough < date;
  const pricing = r.quote ? arithmetic(r.quote, date) : null;
  const claims = v.questions.map((q) => {
    const a = r.answers.find((x) => x.id === q.id);
    const value = a ? normalize(a, q.kind) : null;
    const supported = a?.state === "CONFIRMED_BY_SUPPLIER" && !a.condition;
    const denied = a?.state === "UNSUPPORTED" || (supported && value === "no");
    const answered = !!a && a.state !== "UNKNOWN" && a.state !== "DECLINED_TO_ANSWER";
    const closed =
      !!(supported || denied) &&
      !a?.condition &&
      !expired &&
      !r.limitations &&
      q.category !== "verification" &&
      (q.category !== "budget" || (pricing?.complete && value === r.quote?.total));
    return {
      question: q.id,
      original: a,
      normalized: value,
      answered,
      resolved: !!closed,
      denied,
      source: "SUPPLIER_DECLARATION",
      scope: v.reference,
      revision: v.revision,
      validThrough: r.validThrough,
    };
  });
  return {
    claims,
    pricing,
    expired,
    unresolved: claims.filter((x) => !x.resolved).map((x) => x.question),
  };
}
