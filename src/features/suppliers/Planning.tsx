import type { Planning } from "@/server/services/planning";
import type { PortalContext } from "@/domain/suppliers/profile";
import { remaining, declaration } from "@/domain/capacity/planning";
import { units } from "@/domain/capabilities/taxonomy";
import { Form } from "./Form";
export function Production({ ctx, plan }: { ctx: PortalContext; plan: Planning }) {
  const { items, resources, entries, today } = plan;
  if (!items.length) return <p>Add a capability to plan production.</p>;
  return (
    <>
      <section className="panel block-pad">
        <h2>Production capacity</h2>
        <p>
          {today} · {plan.zone} · Calculated from supplier declarations. No reservation or guarantee.
        </p>
        {items.map((i) => {
          const r = remaining(entries, i.id, i.version, today);
          return (
            <div className="entry" key={i.id}>
              <b>{i.process}</b>
              {r ? (
                <p>
                  {r.declared} declared − {r.committed} committed or held − {r.unavailable} unavailable ={" "}
                  {r.remaining} {r.unit} per {r.period} remaining
                </p>
              ) : (
                "Unknown · Missing or incompatible declarations"
              )}
            </div>
          );
        })}
        <details>
          <summary>Declaration history ({entries.length})</summary>
          {entries.map((e, i) => (
            <div key={i} className="entry">
              {items.find((x) => x.id === e.capability)?.process} · {e.kind} · {e.quantity} {e.unit} per{" "}
              {e.period} · {e.from} – {e.to}
              <small>
                {e.assumptions} · {e.observed}
              </small>
            </div>
          ))}
        </details>
        <h3>Add a declaration or noncommercial hold</h3>
        <small>
          Use the capability’s unit and a consistent resource. An effective declaration replaces the prior
          rate on overlapping dates. Commitments add up.
        </small>
        <Form
          ctx={ctx}
          action="plan"
          values={{ from: today, to: today, unit: items[0].unit }}
          fields={[
            ["capability", "Capability", Object.fromEntries(items.map((i) => [i.id, i.process]))],
            [
              "resource",
              "Resource scope",
              { "": "Capability only", ...Object.fromEntries(resources.map((m) => [m.id, m.name])) },
            ],
            ["kind", "Entry type", declaration.shape.kind.options],
            ["quantity", "Quantity", "number", true],
            ["unit", "Unit", units],
            ["period", "Per", declaration.shape.period.options],
            ["from", "Valid from", "date", true],
            ["to", "Valid through", "date", true],
            ["assumptions", "Assumptions"],
          ]}
          button="Record capacity"
        />
      </section>
    </>
  );
}
