"use client";
import { useState } from "react";
import { bases, treatments, terms, type Terms } from "../../domain/pricing/contracts";
const number = (v: FormDataEntryValue | null) => {
  if (!v) return null;
  if (!/^\d+$/.test(String(v))) throw Error("whole amounts only");
  return Number(v);
};
export function readTerms(f: FormData, originals: Record<string, string>) {
  if (!f.has("structured")) return undefined;
  const get = (k: string) => String(f.get(k) || "");
  const extras = f.getAll("fee").map((id) => {
    const p = "fee." + id + ".",
      at = (k: string) => get(p + k),
      value = number(at("amount"));
    return {
      key: at("key"),
      amount: f.has(p + "range") ? [value, number(at("high"))] : value,
      wording: JSON.stringify([at("amount"), at("high"), at("rate")]),
      disposition: at("disposition"),
      basis: at("basis"),
      condition: at("condition"),
      required: f.has(p + "required"),
      rateBps: number(at("rate")),
      taxBase: at("taxBase") || null,
      rounding: at("rounding") || null,
    };
  });
  const tiers = f.getAll("tier").map((id) => {
    const n = (k: string) => number(f.get("tier." + id + "." + k));
    return {
      from: n("from"),
      to: n("to"),
      amount: n("amount"),
      until: get("tier." + id + ".until") || undefined,
    };
  });
  return terms.parse({
    schema: 1,
    basis: get("basis"),
    packSize: number(get("packSize")),
    batchSize: number(get("batchSize")),
    minimum: number(get("minimum")),
    extras,
    tiers,
    tierMode: get("tierMode") || null,
    start: get("start") || null,
    end: get("end") || null,
    timezone: get("timezone") || null,
    delivered: f.has("delivered"),
    remainderIncluded: f.has("remainder"),
    originals,
  });
}
function choices(name: string, title: string, values: readonly string[], value?: string | null) {
  return (
    <label>
      {title}
      <select name={name} defaultValue={value ?? values[0]}>
        {values.map((v) => (
          <option key={v} value={v}>
            {v || "Unspecified"}
          </option>
        ))}
      </select>
    </label>
  );
}
export function PricingFields({ saved }: { saved?: Terms }) {
  const [fees, setFees] = useState(saved?.extras.map((_, i) => i) ?? []);
  const [bands, setBands] = useState(saved?.tiers.map((_, i) => i) ?? []);
  const [enabled, set] = useState(!!saved);
  return (
    <fieldset>
      <legend>Delivered price terms</legend>
      <label>
        <input
          name="structured"
          type="checkbox"
          checked={enabled}
          onChange={(e) => set(e.target.checked)}
        />{" "}
        Specify pricing basis and inclusions
      </label>
      <fieldset hidden={!enabled} disabled={!enabled} style={{ display: enabled ? "grid" : "none" }}>
        <p>
          Use the unit price above for the selected basis. Separate mandatory charges above are added
          once. Leave those fields blank for items specified below. Enter whole minor units.
        </p>
        <label>
          <input type="checkbox" name="delivered" defaultChecked={saved?.delivered} /> Covers delivery to
          all disclosed destinations
        </label>
        <label>
          <input type="checkbox" name="remainder" defaultChecked={saved?.remainderIncluded} /> All other
          mandatory costs are included in the base, including applicable tax and freight unless listed
          separately
        </label>
        <div className="sg">
          {choices("basis", "Base price per", ["PIECE", "PACK", "BATCH", "ORDER", "LINE"], saved?.basis)}
          {(["minimum", "packSize", "batchSize"] as const).map((k) => (
            <label key={k}>
              {k} in item units
              <input type="number" min="1" name={k} defaultValue={saved?.[k] ?? ""} />
            </label>
          ))}
          {choices("timezone", "Last valid day ends in", ["", "UTC", "Asia/Kolkata"], saved?.timezone)}
          {(["start", "end"] as const).map((k) => (
            <label key={k}>
              Exact validity {k} {k === "end" ? "(exclusive)" : ""}
              <input name={k} defaultValue={saved?.[k] ?? ""} placeholder="2026-12-29T09:00:00+05:30" />
            </label>
          ))}
          {choices("tierMode", "Quantity band pricing", ["", "ALL", "GRADUATED"], saved?.tierMode)}
        </div>
        {bands.map((i) => {
          const t = saved?.tiers[i];
          return (
            <fieldset key={i}>
              <legend>Quantity band · inclusive piece counts</legend>
              <input type="hidden" name="tier" value={i} />
              <div className="sg">
                {(["from", "to", "amount", "until"] as const).map((k) => (
                  <label key={k}>
                    {k}
                    <input name={"tier." + i + "." + k} defaultValue={t?.[k] ?? ""} />
                  </label>
                ))}
              </div>
              <button type="button" onClick={() => setBands(bands.filter((n) => n !== i))}>
                Remove band
              </button>
            </fieldset>
          );
        })}
        <button
          type="button"
          className="outline"
          disabled={bands.length >= 30}
          onClick={() => setBands([...bands, Math.max((saved?.tiers.length ?? 0) - 1, ...bands) + 1])}
        >
          Add quantity band
        </button>
        {fees.map((i) => {
          const c = saved?.extras[i],
            p = "fee." + i + ".",
            range = Array.isArray(c?.amount);
          return (
            <fieldset key={i}>
              <legend>Charge or adjustment</legend>
              <input type="hidden" name="fee" value={i} />
              <div className="sg">
                <label>
                  Charge name
                  <input name={p + "key"} defaultValue={c?.key} placeholder="freight" />
                </label>
                {choices(p + "disposition", "Treatment", treatments, c?.disposition)}
                {choices(p + "basis", "Charge per", bases, c?.basis)}
                <label>
                  Amount or lower bound
                  <input
                    name={p + "amount"}
                    defaultValue={(Array.isArray(c?.amount) ? c.amount[0] : c?.amount) ?? ""}
                    inputMode="numeric"
                  />
                </label>
                <label>
                  <input name={p + "range"} type="checkbox" defaultChecked={range} /> Firm range
                </label>
                <label>
                  Upper bound
                  <input
                    name={p + "high"}
                    defaultValue={Array.isArray(c?.amount) ? (c.amount[1] ?? "") : ""}
                  />
                </label>
                <label>
                  <input type="checkbox" name={p + "required"} defaultChecked={c?.required} /> Required
                  service
                </label>
                <label>
                  Condition
                  <input name={p + "condition"} defaultValue={c?.condition} />
                </label>
                <label>
                  Rate in basis points instead of amount
                  <input name={p + "rate"} defaultValue={c?.rateBps ?? ""} />
                </label>
                {choices(
                  p + "taxBase",
                  "Rate basis · order product or individual lines",
                  ["", "PRODUCT", "LINES"],
                  c?.taxBase,
                )}
                {choices(p + "rounding", "Rate rounding", ["", "HALF_UP", "DOWN", "UP"], c?.rounding)}
              </div>
              <button type="button" onClick={() => setFees(fees.filter((n) => n !== i))}>
                Remove charge
              </button>
            </fieldset>
          );
        })}
        <button
          className="outline"
          type="button"
          disabled={fees.length >= 40}
          onClick={() => setFees([...fees, Math.max((saved?.extras.length ?? 0) - 1, ...fees) + 1])}
        >
          Add charge or adjustment
        </button>
      </fieldset>
    </fieldset>
  );
}
