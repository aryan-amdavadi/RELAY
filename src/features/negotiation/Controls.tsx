import { issue, policy, type Policy } from "../../domain/negotiation/contracts";
import type { FormEvent } from "react";
const names = {
  unit: "Unit price",
  quantity: "Volume",
  days: "Balance days after delivery",
  deposit: "Advance",
  shift: "Delivery shift in days",
  freight: "Include freight",
  tooling: "Include tooling",
  packaging: "Include packaging",
  inspection: "Inspection",
  warranty: "Warranty days",
};
const flags = ["inspection", "freight", "tooling", "packaging"];
const bounds = {
  maximum: "Maximum total",
  minimum: "Minimum units",
  maxDeposit: "Maximum advance",
  minDays: "Minimum balance days",
  rateBps: "Annual financing basis points",
  floor: "Hypothetical supplier floor",
  concessions: "Concessions allowed",
  rounds: "Round limit",
  depth: "Terms per package",
  budget: "Candidate budget",
  limit: "Retain proposals",
  simulations: "Replay budget",
  tolerance: "MESO point tolerance",
};
export function Controls({
  p,
  apply,
  dirty,
  disabled,
}: {
  p: Policy;
  apply: (p?: Policy) => void;
  dirty: () => void;
  disabled: boolean;
}) {
  function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const allow = f.getAll("allow"),
      approve = f.getAll("approve");
    const num = (k: string) => (f.get(k) ? Number(f.get(k)) : undefined);
    const parsed = policy.safeParse({
      ...p,
      allow,
      approve,
      prohibit: issue.options.filter((k) => !allow.includes(k)),
      request: Object.fromEntries(
        allow.map((k) => [k, flags.includes(String(k)) ? true : num(String(k))]),
      ),
      ...Object.fromEntries(Object.keys(bounds).map((k) => [k, num(k)])),
      deadline: f.get("deadline") || undefined,
      certificate: f.has("certificate"),
    });
    if (allow.some((k) => !flags.includes(String(k)) && !f.get(String(k)))) return apply();
    apply(parsed.success ? parsed.data : undefined);
  }
  return (
    <form onSubmit={run} onChange={dirty} autoComplete="off" className="panel block-pad">
      <fieldset disabled={disabled}>
        <legend>Private objectives</legend>
        <p>
          Enter whole minor units for money, including paise for INR. Only checked terms may change.
          Approvals require a saved proposal. Every concession needs a reciprocal request.
        </p>
        {issue.options.map((k) => (
          <div key={k} className="term">
            <label>
              <input type="checkbox" name="allow" value={k} defaultChecked={p.allow.includes(k)} />
              Allow {names[k]}
            </label>
            {!flags.includes(k) ? (
              <input
                aria-label={names[k]}
                name={k}
                type="number"
                min={k === "shift" ? -30 : 0}
                defaultValue={typeof p.request[k] === "number" ? Number(p.request[k]) : ""}
              />
            ) : (
              <small>Request confirmation</small>
            )}
            <label>
              <input type="checkbox" name="approve" value={k} defaultChecked={p.approve.includes(k)} />
              Require approval for {names[k]}
            </label>
          </div>
        ))}
        <h3>Reservation boundaries & search limits</h3>
        <div className="grid">
          {Object.entries(bounds).map(([k, label]) => (
            <label key={k}>
              {label}
              <input type="number" name={k} min={0} defaultValue={p[k as keyof typeof bounds]} />
            </label>
          ))}
          <label>
            Latest arrival
            <input name="deadline" defaultValue={p.deadline} type="date" />
          </label>
          <label>
            <input type="checkbox" name="certificate" defaultChecked={p.certificate} />
            Require independent certification
          </label>
        </div>
        <button className="solid">Compare proposals</button>
      </fieldset>
    </form>
  );
}
