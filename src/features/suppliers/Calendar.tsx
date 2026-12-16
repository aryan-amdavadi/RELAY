import type { Planning } from "@/server/services/planning";
import type { PortalContext } from "@/domain/suppliers/profile";
import { calendar, availability, schedule } from "@/domain/capacity/calendar";
import { Form } from "./Form";
export function Calendar({ ctx, plan, start }: { ctx: PortalContext; plan: Planning; start?: string }) {
  const { items, zone, today, entries, windows } = plan;
  if (!items.length) return <p>Add a capability before scheduling production.</p>;
  const days = calendar(start || today);
  return (
    <>
      <section className="panel block-pad">
        <h2>Availability calendar</h2>
        <p>
          {zone} · A working-day rate and schedule are required. A partial closure blocks that day
          conservatively.
        </p>
        <form className="tools">
          <input type="hidden" name="tab" value="calendar" />
          <input type="date" name="start" aria-label="Calendar start" defaultValue={days[0]} />
          <button className="outline">Show four weeks</button>
        </form>
        {items.map((i) => {
          const cells = days.map((day) => ({
            day,
            state: availability(entries, windows, i.id, i.version, day),
          }));
          return (
            <div key={i.id}>
              <h3>{i.process}</h3>
              <div className="week">
                {cells.map((d) => (
                  <div key={d.day} data-state={d.state}>
                    <b>
                      {new Date(d.day).toLocaleDateString("en-GB", {
                        timeZone: "UTC",
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </b>
                    <br />
                    {d.state}
                  </div>
                ))}
              </div>
              <details>
                <summary>Read as a list</summary>
                {cells.map((d) => (
                  <p key={d.day}>
                    {d.day} · {d.state}
                  </p>
                ))}
              </details>
            </div>
          );
        })}
      </section>
      <section className="panel block-pad">
        <h2>Operating schedule</h2>
        {windows.map((w, i) => (
          <p key={i}>
            {items.find((x) => x.id === w.capability)?.process} · {w.kind} · {w.from} – {w.to} · {w.days}{" "}
            · {w.start}–{w.end} {w.zone}
          </p>
        ))}
        <Form
          ctx={ctx}
          action="schedule"
          values={{ from: today, to: days[27], days: "1,2,3,4,5,6,7", start: "09:00", end: "17:00" }}
          fields={[
            [
              "capability",
              "Scheduled capability",
              Object.fromEntries(items.map((i) => [i.id, i.process])),
            ],
            ["kind", "Window type", schedule.shape.kind.options],
            ["from", "First date", "date", true],
            ["to", "Last date", "date", true],
            ["days", "Weekdays · Monday 1 to Sunday 7, comma separated", "text", true],
            ["start", "Opens", "time", true],
            ["end", "Closes", "time", true],
          ]}
          button="Save schedule"
        />
      </section>
    </>
  );
}
