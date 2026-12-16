import { z } from "zod";
import { amount, size } from "./schema";
import { units } from "./taxonomy";
import { label, note } from "../suppliers/profile";
export const sites = z.strictObject({
  name: label,
  location: label,
  kind: z.enum(["Manufacturing", "Office", "Warehouse"]),
});
export const equipment = z.strictObject({
  name: label,
  facility: z.uuid(),
  capability: z.uuid(),
  kind: z.enum([
    "Production machine",
    "Printing machine",
    "Cutting equipment",
    "Finishing equipment",
    "Assembly line",
    "Manual workstation",
    "Inspection resource",
    "Outsourced resource",
  ]),
  serial: note,
  processes: note,
  materials: note,
  limits: note,
  length: size,
  width: size,
  height: size,
  throughput: amount,
  unit: z.enum(units).default("pieces"),
  period: z.enum(["hour", "day", "week"]).default("day"),
  setup: note,
  schedule: note,
  maintenance: z.enum(["Unknown", "In service", "Under maintenance"]).default("Unknown"),
  availability: z.enum(["Unknown", "Available", "Unavailable"]).default("Unknown"),
  bottleneck: note,
});
