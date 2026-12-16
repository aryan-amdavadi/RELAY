import { useState } from "react";
import { ArrowDownUp, ArrowRight, Check, ChevronDown, CircleAlert, CircleCheck, CircleX, Copy, MessageSquareText, Star, Truck } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";
import { type compareOffers, type Evaluation, type Verdict } from "@/domain/evaluate";
import { dayCount, rupees } from "@/domain/requirements";

const labels: Record<Verdict, string> = {
  FEASIBLE: "Feasible",
  NEEDS_CONFIRMATION: "Needs confirmation",
  INCOMPATIBLE: "Incompatible",
};
const icons = { pass: CircleCheck, fail: CircleX, unknown: CircleAlert };

function SupplierMark({ id }: { id: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className={"mark mark-" + id} fill="currentColor">
      {id === "A" ? <path d="M7 30 18 9h5L12 30zm8 0 9.5-18L34 30h-6l-3.5-7-3.5 7z" />
        : id === "B" ? <path d="M9 9h12a6 6 0 0 1 0 12H9zm0 14h17a4 4 0 0 1 0 8H9z" />
        : <g transform="translate(20 20)">{Array.from({ length: 10 }, (_, i) =>
          <rect key={i} transform={`rotate(${i * 36})`} x="-2.6" y="-13" width="5.2" height="11" rx="2.6" />)}</g>}
    </svg>
  );
}

function FollowUp({ row }: { row: Evaluation }) {
  const [notice, setNotice] = useState("");
  const { offer } = row;
  const message = `Hello Supplier ${offer.id}, can you confirm that all ${offer.scope.quantity} boxes can each have a distinct print at the quoted all-in total of ${rupees(offer.totalPaise!)} and arrive in ${offer.scope.destination} by day ${offer.arrivalDays}?`;
  return (
    <Dialog className="action" title="Confirm individual printing"
      trigger={<><MessageSquareText /> Draft follow-up</>}>
      <p className="muted mb-3">Fictional demo · No messages sent</p>
      <p className="draft">{message}</p>
      <button className="solid mt-5" onClick={async () => {
        try {
          await navigator.clipboard.writeText(message);
          setNotice("Copied");
        } catch {
          setNotice("Select the draft and copy it manually.");
        }
      }}><Copy /> Copy draft</button>
      <span className="ml-3 text-sm" role="status">{notice}</span>
    </Dialog>
  );
}

function Card({ row, recommended }: { row: Evaluation; recommended: boolean }) {
  const { offer, verdict, checks } = row;
  const name = "Supplier " + offer.id;
  const ask = checks.printing.status === "unknown" && offer.totalPaise != null &&
    offer.includesAllCharges && offer.arrivalDays != null;
  return (
    <article aria-label={name} className={"panel card" + (recommended ? " recommended" : "")}>
      {recommended && <span className="ribbon"><Star fill="currentColor" /> Recommended</span>}
      <div className="flex items-center gap-2.5">
        <SupplierMark id={offer.id} />
        <h3>{name}</h3>
        <span className={"badge " + verdict}>{labels[verdict]}</span>
      </div>
      <div className="price flex items-center justify-between gap-2">
        <strong>{checks.budget.observed}</strong>
        <span className="inline-flex items-center gap-2"><Truck /> {offer.arrivalDays == null ? "Unknown" : dayCount(offer.arrivalDays)}</span>
      </div>
      <ul className="space-y-2.5">
        {[checks.budget, checks.delivery, checks.printing].map(check => {
          const Icon = icons[check.status];
          return <li key={check.reason} className={"flex items-center gap-2 " + check.status}>
            <Icon /><span>{check.reason}</span>
          </li>;
        })}
      </ul>
      <div className="actions flex items-center gap-2">
        {ask && <FollowUp row={row} />}
        <Dialog title={name + " · Quote details"} className={ask ? "secondary" : "action"}
          trigger={ask ? "Details" : <>View details <ArrowRight /></>}>
          <p className="muted">Fictional quote · {labels[verdict]}</p>
          {Object.entries(checks).map(([key, check]) =>
            <section className="detail" key={key}>
              <h3 className={check.status}>{check.reason}</h3>
              <p>{check.evidence}</p>
              <dl>
                <dt>Requested</dt><dd>{check.expected}</dd>
                <dt>Quoted</dt><dd>{check.observed}</dd>
              </dl>
            </section>
          )}
        </Dialog>
      </div>
    </article>
  );
}

type Props = { comparison: ReturnType<typeof compareOffers> | null; sample: boolean };

export function Comparison({ comparison, sample }: Props) {
  const [sort, setSort] = useState("Best match");
  const stale = comparison?.results.some(r => r.checks.scope.status === "unknown");
  const rows = !comparison || stale ? [] : [
    ...comparison.feasible,
    ...comparison.results.filter(row => row.verdict !== "FEASIBLE"),
  ];
  const winner = comparison?.recommended;
  const message = !sample ? "No quotes for this brief. Load the example to compare fictional quotes."
    : !comparison ? "Correct the highlighted fields to compare quotes."
    : stale ? "The order has changed. These quotes need reconfirmation. Reset the example to see them again."
    : !winner ? "No feasible offers. Review the constraints and quote details." : null;
  if (sort === "Lowest price") rows.sort((a, b) =>
    (a.offer.totalPaise ?? Infinity) - (b.offer.totalPaise ?? Infinity));
  if (sort === "Fastest arrival") rows.sort((a, b) =>
    (a.offer.arrivalDays ?? Infinity) - (b.offer.arrivalDays ?? Infinity));

  return (
    <section aria-labelledby="offers-title">
      <div className="offers-heading flex items-center justify-between gap-2">
        <h2 id="offers-title">Offer comparison <span>{rows.length}</span></h2>
        {rows.length > 0 && <div className="sort">
          <ArrowDownUp />
          <select aria-label="Sort offers" value={sort} onChange={e => setSort(e.target.value)}>
            <option>Best match</option><option>Lowest price</option><option>Fastest arrival</option>
          </select>
          <ChevronDown />
        </div>}
      </div>
      <div aria-live="polite" aria-atomic="true">
        {message ? <p className="notice">{message}</p>
          : <p className="sr-only">Recommended supplier {winner?.offer.id}</p>}
      </div>
      <div className="cards grid gap-6 lg:grid-cols-3 lg:gap-5">
        {rows.map(row => <Card key={row.offer.id} row={row} recommended={winner === row} />)}
      </div>
      {rows.length > 0 && <p className="note flex items-start justify-center gap-2">
        <Check className="shrink-0" /> All quotes include setup, applicable printing, taxes and delivery.
      </p>}
    </section>
  );
}
