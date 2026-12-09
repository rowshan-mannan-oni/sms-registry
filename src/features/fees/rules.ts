import type { FeeStatus } from "@/generated/prisma/enums";
import { LATE_ENROLMENT_PAYMENT_DAYS, TUITION_DUE_DAY, TUITION_DUE_MONTH } from "@/lib/config";
import { addDays, daysBetween } from "@/lib/dates";

export type ChargeLine = { amountPence: number; dueDate: Date };
export type PaymentLine = { amountPence: number; voidedAt: Date | null };

export type AccountSummary = {
  /** All charges, including negative adjustments. */
  chargedPence: number;
  /** All payments that have not been voided. */
  paidPence: number;
  /** charged − paid. Positive: the student owes money. Negative: they are in credit. */
  balancePence: number;
  outstandingPence: number;
  creditPence: number;
  /** The part of the outstanding balance whose due date has passed. */
  overduePence: number;
  /** Due date of the oldest charge that is still (partly) unpaid and overdue. */
  oldestOverdueDueDate: Date | null;
  daysOverdue: number;
  isOverdue: boolean;
};

/**
 * Works out a student's balance and what is overdue, from raw charges and payments.
 * Nothing here is stored: it is recalculated on every read, so it can never drift.
 *
 * Payments (and negative adjustments such as scholarships) are applied to the
 * charges with the earliest due date first. A charge is overdue when any part
 * of it is unpaid after its due date. On the due date itself it is not yet overdue.
 */
export function summariseAccount(
  charges: readonly ChargeLine[],
  payments: readonly PaymentLine[],
  today: Date,
): AccountSummary {
  const activePayments = payments.filter((p) => p.voidedAt === null);
  const paidPence = sum(activePayments.map((p) => p.amountPence));
  const chargedPence = sum(charges.map((c) => c.amountPence));
  const balancePence = chargedPence - paidPence;

  const creditsPence =
    paidPence + sum(charges.filter((c) => c.amountPence < 0).map((c) => -c.amountPence));
  const debits = charges
    .filter((c) => c.amountPence > 0)
    .toSorted((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  let remainingCredit = creditsPence;
  let overduePence = 0;
  let oldestOverdueDueDate: Date | null = null;

  for (const charge of debits) {
    const covered = Math.min(remainingCredit, charge.amountPence);
    remainingCredit -= covered;
    const unpaid = charge.amountPence - covered;

    if (unpaid > 0 && charge.dueDate < today) {
      overduePence += unpaid;
      oldestOverdueDueDate ??= charge.dueDate;
    }
  }

  return {
    chargedPence,
    paidPence,
    balancePence,
    outstandingPence: Math.max(0, balancePence),
    creditPence: Math.max(0, -balancePence),
    overduePence,
    oldestOverdueDueDate,
    daysOverdue: oldestOverdueDueDate ? daysBetween(oldestOverdueDueDate, today) : 0,
    isOverdue: overduePence > 0,
  };
}

/** "Tuition fee 2026/27 (Home)": the ledger line for a session's tuition. */
export function tuitionDescription(academicYear: string, feeStatus: FeeStatus): string {
  return `Tuition fee ${academicYear} (${feeStatus === "HOME" ? "Home" : "International"})`;
}

/** UK tuition depends on the programme and the student's fee status. */
export function tuitionFeePence(
  programme: { homeFeePence: number; internationalFeePence: number },
  feeStatus: FeeStatus,
): number {
  return feeStatus === "HOME" ? programme.homeFeePence : programme.internationalFeePence;
}

/**
 * Tuition is due on 1 October of the session's first year, but a student who
 * enrols late always gets at least 30 days to pay.
 */
export function tuitionDueDate(sessionStartYear: number, enrolledOn: Date): Date {
  const standardDueDate = new Date(Date.UTC(sessionStartYear, TUITION_DUE_MONTH, TUITION_DUE_DAY));
  const lateEnrolmentDueDate = addDays(enrolledOn, LATE_ENROLMENT_PAYMENT_DAYS);
  return standardDueDate > lateEnrolmentDueDate ? standardDueDate : lateEnrolmentDueDate;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
