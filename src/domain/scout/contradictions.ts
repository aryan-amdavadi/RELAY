import type { Reply } from "./answers";
import type { Check } from "../matching/contracts";
import { arithmetic } from "./quote";
export function contradictions(
  r: Reply,
  checks: Check[],
  previous: Reply | undefined,
  submitted: string,
  quantity: number,
) {
  const issues: { id: string; why: string }[] = [];
  const flag = (id: string, why: string) => issues.push({ id, why });
  const q = r.quote;
  if (q) {
    for (const issue of arithmetic(q, submitted.slice(0, 10)).issues) flag("budget", issue);
    if (
      q.production !== null &&
      q.transit !== null &&
      q.latest &&
      Date.parse(q.latest) < Date.parse(submitted.slice(0, 10)) + (q.production + q.transit) * 86400000
    )
      flag("delivery", "Confirm production and transit dates against the stated arrival.");
    if (q.total !== null && previous?.quote?.total != null && q.total !== previous.quote.total)
      flag("budget", "The previous total differs. Confirm the applicable charges.");
  }
  for (const a of r.answers) {
    const prior = previous?.answers.find((x) => x.id === a.id),
      k = checks.find((x) => x.id === a.id);
    if (
      prior &&
      ["CONFIRMED_BY_SUPPLIER", "UNSUPPORTED"].includes(prior.state) &&
      (prior.value !== a.value || prior.state !== a.state)
    )
      flag(a.id, "This answer changed. Confirm which revision applies.");
    if (a.state !== "CONFIRMED_BY_SUPPLIER") continue;
    if (k?.verdict === "FAIL" && a.value !== "no")
      flag(a.id, "Published limits differ. Confirm the applicable configuration or outsourcing.");
    if (r.limitations || q?.exclusions)
      flag(a.id, "Explain whether the declared limitations affect this answer.");
    if (a.id === "budget" && q?.total != null && Number(a.value) !== q.total)
      flag(a.id, "Reconcile the answer with the quotation total.");
    if (a.id === "delivery" && q?.earliest && q.latest && a.value !== q.earliest + "/" + q.latest)
      flag(a.id, "Confirm the applicable arrival window.");
    if (
      a.id === "capacity" &&
      Number(a.value) < quantity &&
      r.answers.some((x) => x.id === "quantity" && x.value === "yes")
    )
      flag("capacity", "Declared production capacity falls short of the proposed quantity.");
  }
  return issues;
}
