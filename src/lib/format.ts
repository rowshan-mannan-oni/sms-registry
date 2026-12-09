// The only place dates and money are formatted, so the whole UI is consistent.
// Always UK conventions and UK time, whatever time zone the server runs in.

import { CURRENCY, LOCALE, TIMEZONE } from "./config";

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

const shortDate = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "9 Dec 2026". Month as a word, so 03/04 vs 04/03 can't be misread. */
export function formatDate(date: Date): string {
  return shortDate.format(date);
}

const dateTime = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "9 Dec 2026, 14:05" in UK time. */
export function formatDateTime(date: Date): string {
  return dateTime.format(date);
}

const money = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY });

/** 953500 → "£9,535.00". Money is stored as whole pence. */
export function formatMoney(pence: number): string {
  return money.format(pence / 100);
}
