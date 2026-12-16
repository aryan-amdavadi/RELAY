import { z } from "zod";

const positive = z.int().positive();
const text = z.string().trim().min(1, "Required");
const operator = z.enum(["under", "up to"]);
export const scopeSchema = z.object({
  description: text,
  quantity: positive,
  destination: text,
  printing: z.boolean(),
});

export const requirementSchema = scopeSchema.extend({
  budgetPaise: positive,
  unchecked: z.array(text).optional(),
  operator,
  days: positive,
});
export type Requirement = z.infer<typeof requirementSchema>;

// Accept plain digits or correctly grouped Indian currency. Never multiply a float.
export const amount = z.string().trim()
  .regex(/^(?:\d+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/, "Enter rupees with up to two decimals")
  .transform(value => {
    const [whole, fraction = ""] = value.replaceAll(",", "").split(".");
    return Number(whole + fraction.padEnd(2, "0"));
  })
  .pipe(z.int("Amount too large").positive("Enter more than ₹0"));

const count = z.string().trim().regex(/^\d+$/, "Enter a whole number")
  .transform(Number).pipe(z.int("Number too large").positive("Enter at least 1"));

export const draftSchema = z.object({
  description: text,
  quantity: count,
  destination: text,
  printing: z.enum(["required", "optional"], { error: "Choose an option" })
    .transform(value => value === "required"),
  operator,
  days: count,
  budget: amount,
}).transform(({ budget, ...rest }) => ({ ...rest, budgetPaise: budget }));

export type Draft = Omit<z.input<typeof draftSchema>, "printing"> & {
  printing: "required" | "optional" | "";
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
});

export function rupees(paise: number) {
  const remainder = paise % 100;
  return currency.format(Math.trunc(paise / 100)) +
    (remainder ? "." + String(remainder).padStart(2, "0") : "");
}

export const dayCount = (days: number) => days + (days === 1 ? " day" : " days");
