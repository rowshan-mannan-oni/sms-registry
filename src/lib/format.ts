// The only place dates (and, later, money) are formatted, so the whole UI is consistent.
// Always UK conventions and UK time, whatever time zone the server runs in.

import { LOCALE, TIMEZONE } from "./config";

const longDate = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIMEZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "Wednesday 9 December 2026" */
export function formatLongDate(date: Date): string {
  // Built from parts: whether a comma follows the weekday differs between ICU versions.
  const part = Object.fromEntries(longDate.formatToParts(date).map((p) => [p.type, p.value]));
  return `${part.weekday} ${part.day} ${part.month} ${part.year}`;
}

const list = new Intl.ListFormat(LOCALE, { type: "conjunction" });

/** ["a", "b", "c"] → "a, b and c" */
export function formatList(items: string[]): string {
  return list.format(items);
}
