import type { dependencies } from "@/server/services/workflows";
import { Form } from "./Form";
import type { PortalContext } from "@/domain/suppliers/profile";
export function Workflow({
  ctx,
  data: { items, edges },
}: {
  ctx: PortalContext;
  data: Awaited<ReturnType<typeof dependencies>>;
}) {
  const names = Object.fromEntries(items.map((i) => [i.id, i.process]));
  return (
    <section className="panel block-pad">
      <h2>Process dependencies</h2>
      <p>
        Link each required process to a predecessor. Only supported active in-house claims satisfy a named
        dependency here. External steps need separate confirmation.
      </p>
      {items.map((i) => (
        <div className="entry" key={i.id}>
          <b>
            {i.process} · {i.spec.execution}
          </b>
          <p>
            {i.spec.inputs || "Unknown input"} → {i.spec.output || "Unknown output"}
          </p>
          <p>
            Missing or unconfirmed · {i.missing.join(", ") || "None identified"} · Exclusions ·{" "}
            {i.exclusions.join(", ") || "Unknown"}
          </p>
          {edges
            .filter((e) => e.capability === i.id)
            .map((e) => (
              <div key={e.id} className="tools">
                <span>
                  {e.relation} · {names[e.target]} · {e.details.transfer} {e.details.setup}{" "}
                  {e.details.quality} {e.details.optional === "Yes" ? "Optional" : ""}
                </span>
                <Form ctx={ctx} action="unlink" extra={{ id: e.id }} button="Remove link" />
              </div>
            ))}
        </div>
      ))}
      {items.length > 1 ? (
        <Form
          ctx={ctx}
          action="connect"
          fields={[
            ["capability", "From process", names],
            ["relation", "Relationship", ["DEPENDS_ON", "CAN_PRECEDE", "SUBCONTRACTS_TO"]],
            ["target", "To process", names],
            ["optional", "Optional sequence (CAN_PRECEDE only)", ["No", "Yes"]],
            ["transfer", "Transfer requirement"],
            ["setup", "Setup requirement"],
            ["quality", "Quality checkpoint"],
          ]}
          button="Link processes"
        />
      ) : (
        <small>Create a second capability to link processes.</small>
      )}
    </section>
  );
}
