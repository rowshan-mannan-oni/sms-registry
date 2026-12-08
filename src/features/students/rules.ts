import type { EnrolmentStatus } from "@/generated/prisma/enums";
import {
  MAX_ENROLMENT_AGE,
  MIN_ENROLMENT_AGE,
  SESSION_START_MONTH,
  STUDENT_NUMBER_PREFIX,
} from "@/lib/config";

/** SMS-2026-0001. The sequence widens past 9999 instead of breaking. */
export function formatStudentNumber(intakeYear: number, sequence: number): string {
  return `${STUDENT_NUMBER_PREFIX}-${intakeYear}-${String(sequence).padStart(4, "0")}`;
}

/** "2026/27": UK sessions run September to August. */
export function academicYearFor(date: Date): string {
  const year = date.getUTCFullYear();
  const startYear = date.getUTCMonth() >= SESSION_START_MONTH ? year : year - 1;
  return formatAcademicYear(startYear);
}

export function formatAcademicYear(startYear: number): string {
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/** The calendar year a session starts in: "2026/27" → 2026. */
export function sessionStartYear(academicYear: string): number {
  return Number(academicYear.slice(0, 4));
}

/** Accepts "2026/27" but rejects "2026/28" or "2026-27": the years must be consecutive. */
export function isValidAcademicYear(value: string): boolean {
  const match = /^(\d{4})\/(\d{2})$/.exec(value);
  if (!match) return false;
  return formatAcademicYear(Number(match[1])) === value;
}

/** Age in whole years on a given date (both date-only, UTC midnight). */
export function ageOn(dateOfBirth: Date, on: Date): number {
  let age = on.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const birthdayNotYetReached =
    on.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (on.getUTCMonth() === dateOfBirth.getUTCMonth() && on.getUTCDate() < dateOfBirth.getUTCDate());
  if (birthdayNotYetReached) age -= 1;
  return age;
}

export function isPlausibleEnrolmentAge(dateOfBirth: Date, today: Date): boolean {
  const age = ageOn(dateOfBirth, today);
  return age >= MIN_ENROLMENT_AGE && age <= MAX_ENROLMENT_AGE;
}

// ─── Status changes ─────────────────────────────────────────────────────────

/**
 * Which status changes a Registry would actually make:
 * - COMPLETED is final (an award has been made).
 * - WITHDRAWN can return to ENROLLED (re-admission).
 * - DEFERRED students either resume or withdraw.
 */
const ALLOWED_TRANSITIONS: Record<EnrolmentStatus, readonly EnrolmentStatus[]> = {
  ENROLLED: ["DEFERRED", "WITHDRAWN", "COMPLETED"],
  DEFERRED: ["ENROLLED", "WITHDRAWN"],
  WITHDRAWN: ["ENROLLED"],
  COMPLETED: [],
};

/** Deferral and withdrawal always need a recorded reason. */
const REASON_REQUIRED: readonly EnrolmentStatus[] = ["DEFERRED", "WITHDRAWN"];

export function allowedNextStatuses(from: EnrolmentStatus): readonly EnrolmentStatus[] {
  return ALLOWED_TRANSITIONS[from];
}

export function requiresReason(to: EnrolmentStatus): boolean {
  return REASON_REQUIRED.includes(to);
}

export type StatusChangeCheck = { ok: true } | { ok: false; error: string };

export function checkStatusChange(
  from: EnrolmentStatus,
  to: EnrolmentStatus,
  reason?: string | null,
): StatusChangeCheck {
  if (from === to) return { ok: false, error: `Student is already ${to.toLowerCase()}.` };
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    return { ok: false, error: `Cannot change status from ${from} to ${to}.` };
  }
  if (requiresReason(to) && !reason?.trim()) {
    return { ok: false, error: `A reason is required when a student is ${to.toLowerCase()}.` };
  }
  return { ok: true };
}
