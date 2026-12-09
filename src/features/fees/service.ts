// Use cases that change a student's fee account. Money is never deleted or edited:
// a mistake is put right with a void (payments) or an adjustment (charges).

import { db } from "@/lib/db";
import { dateOnly, todayInLondon } from "@/lib/dates";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import type { ChargeInput, PaymentInput } from "./schemas";

async function findStudent(studentId: string) {
  const student = await db.student.findUnique({
    where: { id: studentId },
    select: { id: true, academicYear: true },
  });
  if (!student) throw new NotFoundError("This student doesn't exist.");
  return student;
}

/**
 * Records money received. Allowed whatever the student's status: a withdrawn
 * student still owes what they owe. A reference already used by another active
 * payment is refused by the database (409), which also stops a double click or
 * two staff entering the same receipt.
 */
export async function recordPayment(studentId: string, input: PaymentInput, staffUserId: string) {
  const paidOn = dateOnly(input.paidOn);
  if (paidOn > todayInLondon()) {
    throw new ValidationError({ paidOn: ["The payment date can't be in the future."] });
  }
  await findStudent(studentId);

  return db.payment.create({
    data: {
      studentId,
      amountPence: input.amount,
      paidOn,
      reference: input.reference,
      method: input.method,
      note: input.note,
      recordedById: staffUserId,
    },
    select: { id: true, amountPence: true, reference: true },
  });
}

/**
 * Voids a payment (bounced, reversed or entered by mistake). The row stays, with
 * when, why and by whom; it stops counting towards the balance and its reference
 * can be used again. The update only applies to a payment that is still active,
 * so two people voiding at once can't overwrite the first reason.
 */
export async function voidPayment(paymentId: string, reason: string, staffUserId: string) {
  const { count } = await db.payment.updateMany({
    where: { id: paymentId, voidedAt: null },
    data: { voidedAt: new Date(), voidReason: reason, voidedById: staffUserId },
  });
  if (count === 0) {
    const payment = await db.payment.findUnique({
      where: { id: paymentId },
      select: { voidedAt: true, voidedBy: { select: { name: true } } },
    });
    if (!payment) throw new NotFoundError("This payment doesn't exist.");
    const by = payment.voidedBy?.name ? ` by ${payment.voidedBy.name}` : "";
    throw new ConflictError(
      `This payment was already voided on ${formatDate(payment.voidedAt!)}${by}. Reload the page to see the latest account.`,
    );
  }
  return { id: paymentId, voided: true };
}

/**
 * Adds a charge (the student owes more) or a credit (discount, scholarship or
 * waiver, stored as a negative adjustment). Both belong to the student's current
 * session. A credit takes effect at once, so its due date is today.
 * A credit bigger than the balance is allowed: the account shows as in credit.
 */
export async function addCharge(studentId: string, input: ChargeInput, staffUserId: string) {
  const student = await findStudent(studentId);
  const isCredit = input.kind === "CREDIT";

  return db.feeCharge.create({
    data: {
      studentId,
      type: isCredit ? "ADJUSTMENT" : "OTHER",
      academicYear: student.academicYear,
      description: input.description,
      amountPence: isCredit ? -input.amount : input.amount,
      dueDate: isCredit ? todayInLondon() : dateOnly(input.dueDate),
      createdById: staffUserId,
    },
    select: { id: true, type: true, amountPence: true },
  });
}
