import type { getSettings } from "../../server/scout/preferences";
import type { Act } from "./client";
export type Config = Awaited<ReturnType<typeof getSettings>>;
export function Preferences({ config, act, supplier }: { config: Config; act: Act; supplier: boolean }) {
  if (!config) return null;
  const { settings: s, version } = config;
  return (
    <details>
      <summary>Communication preferences</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const csv = (k: string) =>
            String(f.get(k) ?? "")
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean);
          void act("settings", {
            version,
            settings: {
              enabled: f.has("enabled"),
              notifications: f.has("notifications"),
              categories: csv("categories"),
              regions: csv("regions"),
              pause: f.get("pause") || null,
              min: Number(f.get("min")) || null,
              max: Number(f.get("max")) || null,
              unit: f.get("unit") || "",
              interval: Number(f.get("interval")),
              preference: f.get("preference") ?? "Structured",
            },
          });
        }}
      >
        <p>These settings apply to this workspace. Publishing a passport does not enable inquiries.</p>
        <label>
          <input type="checkbox" name="notifications" defaultChecked={s.notifications} /> Internal
          notifications
        </label>
        <label>
          Suggested follow-up interval in days
          <input name="interval" type="number" min={1} max={90} defaultValue={s.interval} />
        </label>
        {supplier && (
          <>
            <label>
              <input type="checkbox" name="enabled" defaultChecked={s.enabled} /> Accept internal
              inquiries
            </label>
            <p>Optional restrictions. Use exact names separated by commas. A blank list allows all.</p>
            <div className="sg">
              <label>
                Categories
                <input name="categories" defaultValue={s.categories.join(", ")} />
              </label>
              <label>
                Service regions
                <input name="regions" defaultValue={s.regions.join(", ")} />
              </label>
              <label>
                Pause through UTC
                <input name="pause" type="date" defaultValue={s.pause ?? ""} />
              </label>
              <label>
                Minimum order
                <input name="min" type="number" min={1} defaultValue={s.min ?? ""} />
              </label>
              <label>
                Maximum order
                <input name="max" type="number" min={1} defaultValue={s.max ?? ""} />
              </label>
              <label>
                Order unit for limits
                <input name="unit" defaultValue={s.unit} placeholder="boxes" />
              </label>
              <label>
                Response preference
                <select name="preference" defaultValue={s.preference}>
                  <option>Structured</option>
                  <option>Clarify first</option>
                </select>
              </label>
            </div>
          </>
        )}
        <button className="outline">Save communication preferences</button>
      </form>
    </details>
  );
}
