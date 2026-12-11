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

const londonParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** A moment as UK wall-clock time, "2026-12-20T12:00" (the form of a datetime-local input). */
export function toLondonDateTime(at: Date): string {
  const p = Object.fromEntries(londonParts.formatToParts(at).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/**
 * "2026-12-20T12:00" typed as UK time → the moment it means, so a 12:00 deadline is
 * 12:00 in London in winter (GMT) and summer (BST). Returns null for a time that
 * doesn't exist, like 30 February or 01:30 on the night the clocks go forward.
 */
export function fromLondonDateTime(local: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const asIfUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // London is UTC+0 or UTC+1. Try both; keep the one that reads back as what was typed.
  for (const offsetHours of [0, 1]) {
    const at = new Date(asIfUtc - offsetHours * 60 * 60 * 1000);
    if (toLondonDateTime(at) === local) return at;
  }
  return null;
}
