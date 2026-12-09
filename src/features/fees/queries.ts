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
