import { TIMEZONE } from "@/lib/config";

// Calendar dates (date of birth, due dates, payment dates) are stored as
// Postgres DATE, which Prisma returns as a JS Date at UTC midnight.
// These helpers keep all date-only maths in that same "UTC midnight" form.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Today's calendar date in the UK, as UTC midnight. Server clock, never the browser's. */
export function todayInLondon(now: Date = new Date()): Date {
  // en-CA formats as YYYY-MM-DD.
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return dateOnly(ymd);
}

/** "2026-10-01" → Date at 2026-10-01T00:00:00Z. Throws on invalid input. */
export function dateOnly(ymd: string): Date {
  const date = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== ymd) {
    throw new Error(`Invalid date: ${ymd}`);
  }
  return date;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

/** Whole days from `from` to `to` (both date-only). Positive when `to` is later. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}
