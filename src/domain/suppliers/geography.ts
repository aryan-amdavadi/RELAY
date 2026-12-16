import { z } from "zod";
import { normalize } from "../capabilities/taxonomy";
const manual = z.string().max(120).default("");
const declaration = z.enum(["Unknown", "Yes", "No"]).default("Unknown");
export const coverage = z.strictObject({
  country: manual,
  state: manual,
  city: manual,
  postal: manual,
  regionCode: manual,
  pickup: declaration,
  localDelivery: declaration,
  domestic: declaration,
  international: declaration,
});
export function destination(
  service: z.infer<typeof coverage>,
  target: Partial<Pick<typeof service, "country" | "state" | "city" | "postal" | "regionCode">>,
  mode: "pickup" | "localDelivery" | "domestic" | "international",
) {
  if (service[mode] === "No") return "UNSUPPORTED";
  const fields = ["country", "state", "city", "postal", "regionCode"] as const;
  if (service[mode] !== "Yes" || !fields.some((k) => !!target[k])) return "UNKNOWN";
  for (const k of fields)
    if (service[k] && (!target[k] || normalize(service[k]) !== normalize(target[k]!))) return "UNKNOWN";
  if (!fields.some((k) => service[k] && target[k])) return "UNKNOWN";
  return "DECLARED";
}
