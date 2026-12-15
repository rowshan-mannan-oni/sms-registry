// Read-only fee queries. The balance is worked out from the rows on every read.

import { db } from "@/lib/db";
import { todayInLondon } from "@/lib/dates";
import { summariseAccount } from "./rules";

/**
 * A student's charges, payments and balance.
 * Students see only active payments; staff also see voided ones, with why and by whom.
 */
export async function getStudentAccount(
  studentId: string,
  { includeVoided }: { includeVoided: boolean },
) {
  const [charges, payments] = await Promise.all([
    db.feeCharge.findMany({
      where: { studentId },
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        type: true,
        academicYear: true,
        description: true,
        amountPence: true,
        dueDate: true,
        createdAt: true,
        createdBy: { select: { name: true } },
      },
    }),
    db.payment.findMany({
      where: { studentId, ...(!includeVoided && { voidedAt: null }) },
      orderBy: [{ paidOn: "desc" }, { recordedAt: "desc" }],
      select: {
        id: true,
        amountPence: true,
        paidOn: true,
        reference: true,
        method: true,
        note: true,
        recordedAt: true,
        voidedAt: true,
        voidReason: true,
        recordedBy: { select: { name: true } },
        voidedBy: { select: { name: true } },
      },
    }),
  ]);

  return { charges, payments, summary: summariseAccount(charges, payments, todayInLondon()) };
}

export type StudentAccount = Awaited<ReturnType<typeof getStudentAccount>>;

/**
 * Every student with an overdue balance, most days overdue first, then the largest
 * amount. Withdrawn students stay on it: leaving doesn't clear the debt.
 * shortcut: each candidate's account is summarised in the app (one query, no N+1);
 * fine for a few thousand students. Move the sums into SQL if the list gets slow.
 */
export async function listOverdueAccounts(today: Date = todayInLondon(), studentIds?: string[]) {
  const students = await db.student.findMany({
    // Only students with a charge already past due can be overdue; `studentIds` narrows it.
    where: {
      ...(studentIds && { id: { in: studentIds } }),
      feeCharges: { some: { amountPence: { gt: 0 }, dueDate: { lt: today } } },
    },
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      status: true,
      feeHoldWaivedAt: true,
      feeCharges: { select: { amountPence: true, dueDate: true } },
      payments: { where: { voidedAt: null }, select: { amountPence: true, voidedAt: true } },
    },
  });
  return students
    .map(({ feeCharges, payments, ...student }) => ({
      ...student,
      summary: summariseAccount(feeCharges, payments, today),
    }))
    .filter((s) => s.summary.isOverdue)
    .toSorted(
      (a, b) =>
        b.summary.daysOverdue - a.summary.daysOverdue ||
        b.summary.overduePence - a.summary.overduePence,
    );
}
