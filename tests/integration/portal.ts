import { fixture, run } from "./helpers";
import { team } from "../../src/server/services/teams";
import { onboarding } from "../../src/server/services/portal";
export const steps = [
  { name: "Fictional Print", description: "Synthetic studio", admin: "Private fixture", type: "Print" },
  { base: "Office", areas: "Surat" },
  { category: "Packaging", products: "Boxes" },
  { operations: "Print" },
  { orders: "100 boxes" },
  {},
  {},
  { visibility: "MARKETPLACE_VISIBLE" },
];
export async function studio() {
  const a = await fixture();
  await run(a, (c) => team(c, { type: "createOrg", name: "Synthetic studio" }));
  for (const [step, data] of steps.entries())
    await run(a, (c) => onboarding(c, step, { action: "step", step, data }));
  await run(a, (c) => onboarding(c, 8, { action: "activate" }));
  return a;
}
