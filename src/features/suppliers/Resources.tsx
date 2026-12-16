import { Form } from "./Form";
import { equipment, sites } from "@/domain/capabilities/resources";
import { units } from "@/domain/capabilities/taxonomy";
import type { PortalContext } from "@/domain/suppliers/profile";
import type { Inventory } from "@/server/services/resources";
export function Resources({
  ctx,
  stock: { items, locations, resources },
}: {
  ctx: PortalContext;
  stock: Inventory;
}) {
  const m = equipment.shape;
  return (
    <>
      <section className="panel block-pad">
        <h2>Facilities</h2>
        {locations.map((l) => (
          <p key={l.id}>
            {l.name} · {l.details.kind} · {l.details.location}
          </p>
        ))}
        <Form
          action="facility"
          ctx={ctx}
          fields={[
            ["name", "Facility name", "text", true],
            ["location", "Operating address", "text", true],
            ["kind", "Site type", sites.shape.kind.options],
          ]}
          button="Add facility"
        />
      </section>
      <section className="panel block-pad">
        <h2>Production resources</h2>
        <p>Equipment stays private. Nominal throughput does not establish remaining capacity.</p>
        {resources.map((r) => (
          <details key={r.id}>
            <summary>
              {r.name} · {r.details.kind}
            </summary>
            {Object.entries(r.details)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <p key={k}>
                  {k} · {v}
                </p>
              ))}
          </details>
        ))}
        {items.length && locations.length ? (
          <Form
            action="resource"
            ctx={ctx}
            fields={[
              ["name", "Resource name", "text", true],
              ["kind", "Resource type", m.kind.options],
              ["facility", "Facility", Object.fromEntries(locations.map((l) => [l.id, l.name]))],
              [
                "capability",
                "Primary capability",
                Object.fromEntries(items.map((i) => [i.id, i.process])),
              ],
              ["serial", "Private serial"],
              ["processes", "Supported processes"],
              ["materials", "Materials"],
              ["limits", "Technical limits"],
              ["length", "Maximum length (mm)"],
              ["width", "Maximum width (mm)"],
              ["height", "Maximum height (mm)"],
              ["throughput", "Nominal throughput"],
              ["unit", "Throughput unit", units],
              ["period", "Per", ["hour", "day", "week"]],
              ["setup", "Setup time"],
              ["bottleneck", "Shared bottleneck identifier"],
              ["schedule", "Operating schedule"],
              ["maintenance", "Maintenance", ["Unknown", "In service", "Under maintenance"]],
              ["availability", "Availability", ["Unknown", "Available", "Unavailable"]],
            ]}
            button="Register resource"
          />
        ) : (
          <p>Add a facility and capability first.</p>
        )}
      </section>
    </>
  );
}
