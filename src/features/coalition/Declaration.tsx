import { declaration, type Terms } from "../../domain/coalition/model";
const checks = {
  fits: "Exact process, material, dimensions and tolerance",
  accepts: "Accept outside inputs",
  parallel: "Independent parallel capacity",
  split: "Accept split lots",
  quality: "Required grade and acceptance",
};
const numbers = ["capacity", "minimum", "maximum", "lot", "yieldBps", "setup"] as const;
export function Declaration({ saved: s, day }: { saved?: Terms; day: string }) {
  const toggle = (k: string, title: string, v?: boolean | null) => (
    <label key={k}>
      {title}
      <select name={"task." + k} defaultValue={v == null ? "" : String(v)}>
        <option value="">Unknown</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    </label>
  );
  return (
    <fieldset>
      <legend>Task declaration</legend>
      <p>
        Use common identifiers for shared equipment. Capacity covers this entire calendar. List working
        day offsets from {day}, separated by commas. Enter yield in basis points, setup in days, and
        arrival as final transit days after production. Blank means unknown.
      </p>
      <div className="sg">
        {(["facility", "resource"] as const).map((k) => (
          <label key={k}>
            {k} reference
            <input name={"task." + k} defaultValue={s?.[k] ?? ""} />
          </label>
        ))}
        {Object.entries(checks).map(([k, title]) => toggle(k, title, s?.[k as keyof typeof checks]))}
        {numbers.map((k) => (
          <label key={k}>
            {k}
            <input
              name={"task." + k}
              type="number"
              min={k === "setup" ? 0 : 1}
              defaultValue={s?.[k] ?? ""}
            />
          </label>
        ))}
        <label>
          Working days
          <input name="task.calendar" placeholder="0,1,2,3,4" defaultValue={s?.calendar?.join(",")} />
        </label>
        {(["duration", "arrival", "transfer"] as const).map((k) => (
          <label key={k}>
            {k} days · min/max
            <input
              name={"task." + k}
              placeholder="1/2"
              defaultValue={(k === "transfer" ? s?.handoff?.days : s?.[k])?.join("/")}
            />
          </label>
        ))}
        {toggle("route", "Inbound route supported", s?.handoff?.route)}
        {(["owner", "acceptance", "packaging", "amount"] as const).map((k) => (
          <label key={k}>
            Inbound {k === "amount" ? "charge per incoming lot in minor units" : k}
            <input name={"task." + k} defaultValue={s?.handoff?.[k] ?? ""} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function readDeclaration(f: FormData) {
  const str = (k: string) => String(f.get("task." + k) ?? "").trim(),
    num = (k: string) => (str(k) ? Number(str(k)) : null),
    flag = (k: string) => (str(k) ? str(k) === "true" : null);
  function list(k: string, sep = "/") {
    if (!str(k)) return null;
    return str(k)
      .split(sep)
      .map((v) => (/^\d+$/.test(v.trim()) ? Number(v) : NaN));
  }
  return declaration.parse({
    facility: str("facility") || null,
    resource: str("resource") || null,
    ...Object.fromEntries(Object.keys(checks).map((k) => [k, flag(k)])),
    ...Object.fromEntries(numbers.map((k) => [k, num(k)])),
    duration: list("duration"),
    arrival: list("arrival"),
    calendar: list("calendar", ","),
    handoff: ["owner", "packaging", "acceptance", "route", "transfer", "amount"].some((k) => str(k))
      ? {
          owner: str("owner"),
          packaging: str("packaging"),
          acceptance: str("acceptance"),
          amount: num("amount"),
          days: list("transfer"),
          route: flag("route"),
        }
      : null,
  });
}
