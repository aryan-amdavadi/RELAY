import { fact, surface } from "./evidence";
import type { Fact } from "./schemas";
import type { Key } from "../procurement/categories";

const india = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const today = (instant: string) => india.format(new Date(instant));
export const daysBetween = (start: string, end: string) =>
  (Date.parse(end) - Date.parse(start)) / 86400000;
function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
function calendar(raw: string) {
  const match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(raw);
  const parts = raw.replace(/,/g, "").split(/[ /.-]+/);
  let [day, month, year] = parts;
  if (match) [, year, month, day] = match;
  else if (/^[a-z]/i.test(day)) [day, month] = [month, day];
  if (!year || year.length !== 4 || +year < 1900) return;
  if (/^[a-z]/i.test(month)) {
    month = String(months.indexOf(month.toLowerCase().slice(0, 3)) + 1);
  } else if (!match && +day <= 12 && +month <= 12) return;
  const date = year + "-" + month.padStart(2, "0") + "-" + day.padStart(2, "0");
  if (Number.isFinite(Date.parse(date)) && shift(date, 0) === date) return date;
}

const datePattern =
  /(?<![\d-])(?:(on or before|before|by|within|in|after|between|from|to|and|on)\s+)?(tomorrow|कल|કાલે|(\d{1,5})\s+(business |working )?(days?|weeks?|din|दिन|દિવસ)(?: ke andar| mein| me| में| માં)?|\d{4}-\d\d-\d\d|\d\d?[/. -]\d\d?[/. -]\d{2,4}|\d\d? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*,? \d{4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d\d?,? \d{4})(?![a-z\d])/gi;

export function dates(text: string, instant: string) {
  const s = surface(text);
  const start = today(instant);
  let previous = 0;
  const result: Fact[] = [];
  for (const m of s.matchAll(datePattern)) {
    const context =
      s
        .slice(previous, m.index)
        .split(/[,;.!]/)
        .at(-1) ?? "";
    previous = m.index + m[0].length;
    const anchor =
      context
        .match(
          /dispatch|ship(?:ped|ping)?|production|manufacturing|artwork|approval|event|deliver\w*|arriv\w*/gi,
        )
        ?.at(-1) ?? "";
    const field: Key = /dispatch|ship/i.test(anchor)
      ? "dispatch"
      : /production|manufactur/i.test(anchor)
        ? "production"
        : /event/i.test(anchor)
          ? "event"
          : /approval|artwork/i.test(anchor)
            ? "approval"
            : !anchor && /^(to|and)$/i.test(m[1])
              ? (result.at(-1)?.field ?? "deadline")
              : "deadline";
    const offset = m[3]
      ? +m[3] * (/week/i.test(m[5]) ? 7 : 1)
      : /tomorrow|कल|કાલે/i.test(m[2])
        ? 1
        : null;
    const date = m[4]
      ? undefined
      : offset !== null
        ? offset > 0 && offset <= 36500
          ? shift(start, offset)
          : undefined
        : calendar(m[2]);
    const operator = /^before$/i.test(m[1])
      ? "<"
      : /^after$/i.test(m[1])
        ? ">"
        : /between|from/i.test(m[1])
          ? ">="
          : /^on$/i.test(m[1])
            ? "="
            : "<=";
    const explanation = m[4]
      ? "Business days need an explicit calendar date."
      : !date
        ? "Enter an unambiguous date with a four-digit year."
        : date < start || (date === start && operator === "<")
          ? "This date has passed."
          : undefined;
    result.push(
      fact(text, m, field, m[0] + (date && date !== m[0] ? " → " + date : ""), {
        date,
        operator,
        unit: "calendar date",
        explanation,
        method: offset !== null ? "derived" : "explicit",
      }),
    );
  }
  return result;
}
